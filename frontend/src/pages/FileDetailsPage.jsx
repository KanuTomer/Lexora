import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useParams } from "react-router-dom";
import Breadcrumb from "../components/Breadcrumb.jsx";
import CommentsSection from "../components/files/CommentsSection.jsx";
import FileThumbnail from "../components/files/FileThumbnail.jsx";
import RatingStars from "../components/files/RatingStars.jsx";
import { formatBytes, formatDate, formatRating, getFileFormat } from "../components/files/fileUtils.js";
import Badge, { FileTypeBadge } from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { useFeedback } from "../components/ui/Feedback.jsx";
import { PageHeader, Skeleton } from "../components/ui/States.jsx";
import { patchCachedFile, queryClient } from "../lib/queryClient.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getFileById, incrementDownload, rateFile, removeFileRating } from "../services/api.js";

export default function FileDetailsPage() {
  const { fileId } = useParams();
  const fileQuery = useQuery({ queryKey: ["file", fileId], queryFn: () => getFileById(fileId) });
  const file = fileQuery.data;
  const { currentUser } = useAuth();
  const { toast } = useFeedback();

  const rate = useMutation({
    mutationFn: (value) => (value ? rateFile(fileId, value) : removeFileRating(fileId)),
    onSuccess: (totals) => {
      queryClient.setQueryData(["file", fileId], (current) => ({ ...current, ...totals }));
      patchCachedFile({ id: fileId, ratingCount: totals.ratingCount, ratingTotal: totals.ratingTotal });
    },
    onError: (error) => toast(error.response?.data?.message ?? "Could not save your rating", { tone: "error" }),
  });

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
    ["Format", getFileFormat(file)?.toUpperCase() ?? "-"],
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

      <section className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-line bg-canvas p-4 shadow-card" aria-label="Ratings">
        <div className="flex items-center gap-2">
          <RatingStars value={file.ratingCount ? file.ratingTotal / file.ratingCount : 0} label="Average rating" />
          <span className="text-sm text-muted">
            {file.ratingCount ? `${formatRating(file)} from ${file.ratingCount} ${file.ratingCount === 1 ? "rating" : "ratings"}` : "No ratings yet"}
          </span>
        </div>
        {file.uploadedById !== currentUser?.id ? (
          <div className="flex items-center gap-2 sm:ml-auto">
            <span className="text-sm text-muted">{file.myRating ? "Your rating" : "Rate this file"}</span>
            <RatingStars value={file.myRating ?? 0} onRate={(value) => rate.mutate(value)} disabled={rate.isPending} label="Your rating" />
          </div>
        ) : null}
      </section>

      <CommentsSection fileId={file.id} />
    </div>
  );
}
