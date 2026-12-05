import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileThumbnail from "../components/files/FileThumbnail.jsx";
import { formatBytes, formatDate } from "../components/files/fileUtils.js";
import Badge, { FileTypeBadge } from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { PageHeader, Skeleton } from "../components/ui/States.jsx";
import { patchCachedFile, queryClient } from "../lib/queryClient.js";
import { getFileById, incrementDownload } from "../services/api.js";

export default function FileDetailsPage() {
  const { fileId } = useParams();
  const fileQuery = useQuery({ queryKey: ["file", fileId], queryFn: () => getFileById(fileId) });
  const file = fileQuery.data;

  function handleOpen() {
    // Open inside the click handler so popup blockers allow it, then count the download.
    window.open(file.fileUrl, "_blank", "noopener,noreferrer");
    incrementDownload(file.id)
      .then((updatedFile) => {
        queryClient.setQueryData(["file", fileId], (current) => ({ ...current, ...updatedFile }));
        patchCachedFile(updatedFile);
      })
      .catch((error) => console.error("Failed to record download", error));
  }

  if (fileQuery.isPending) {
    return (
      <div className="max-w-3xl space-y-4">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (fileQuery.isError || !file) {
    return <Alert>Could not load this file. It may have been removed.</Alert>;
  }

  const details = [
    ["Subject", `${file.subject?.subjectCode ?? ""} · ${file.subject?.subjectName ?? "-"}`],
    ["Semester", `Semester ${file.subject?.semester?.number ?? "-"}`],
    ["Uploaded by", file.uploadedBy?.name || file.uploadedBy?.username || "-"],
    ["Updated", formatDate(file.updatedAt) || "-"],
    ["Size", formatBytes(file.size) || "-"],
    ["Downloads", file.downloads ?? 0],
  ];

  return (
    <div className="max-w-3xl">
      <Breadcrumb
        items={[
          { label: `Semester ${file.subject?.semester?.number ?? ""}` },
          { label: file.subject?.subjectCode ?? "Subject", to: `/subjects/${file.subjectId}` },
          { label: file.title },
        ]}
      />
      <PageHeader
        title={file.title}
        actions={
          <Button onClick={handleOpen}>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Open file
          </Button>
        }
      >
        <div className="mb-2 flex flex-wrap gap-1.5">
          <FileTypeBadge type={file.fileType} />
          {file.status === "pending" ? <Badge tone="amber">Pending review</Badge> : null}
          {file.status === "rejected" ? <Badge tone="rose">Rejected</Badge> : null}
        </div>
      </PageHeader>

      <div className="flex flex-col gap-4 rounded-xl border border-line bg-canvas p-4 shadow-card sm:flex-row">
        <FileThumbnail file={file} className="h-40 w-32 shrink-0" />
        <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd className="font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
