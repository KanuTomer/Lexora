import { FolderOpen } from "lucide-react";
import { useState } from "react";
import FileRow from "./FileRow.jsx";
import { EditFileModal, FilePreviewModal, ReportFileModal } from "./FileModals.jsx";
import PaginationControls from "../PaginationControls.jsx";
import { useFeedback } from "../ui/Feedback.jsx";
import { EmptyState } from "../ui/States.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useBookmarks } from "../../hooks/useBookmarks.js";
import { invalidateFileData, patchCachedFile } from "../../lib/queryClient.js";
import { deleteFile, incrementDownload, reportFile, updateFile } from "../../services/api.js";

// Rows plus everything you can do with a file: preview, open, bookmark, report, and edit
// or delete your own. Changes go through the API and refresh the cached lists.
export default function FileList({
  files = [],
  emptyMessage = "No files yet — be the first to upload one.",
  emptyAction,
  pagination,
  variant = "dashboard",
  highlight,
}) {
  const { currentUser } = useAuth();
  const { toast, confirm } = useFeedback();
  const { bookmarkedIds, toggleBookmark } = useBookmarks();
  const currentUserId = currentUser?.id ?? null;
  // Keyed per user so report flags do not leak between accounts on a shared browser.
  const reportedStorageKey = `reportedFileIds:${currentUserId ?? "anonymous"}`;
  const [reportedIds, setReportedIds] = useState(() => new Set(JSON.parse(localStorage.getItem(reportedStorageKey) ?? "[]")));
  const [previewFile, setPreviewFile] = useState(null);
  const [editingFile, setEditingFile] = useState(null);
  const [reportingFile, setReportingFile] = useState(null);

  function handleOpenFile(file) {
    // Open synchronously inside the click handler; opening after an await gets
    // treated as an unsolicited popup and blocked (notably by Safari).
    window.open(file.fileUrl, "_blank", "noopener,noreferrer");

    if (!currentUser) {
      return;
    }

    incrementDownload(file.id)
      .then(patchCachedFile)
      .catch((error) => console.error("Failed to record download", error));
  }

  async function handleSave(file, payload) {
    await updateFile(file.id, payload);
    invalidateFileData();
    setEditingFile(null);
    toast("File updated.");
  }

  async function handleDelete(file) {
    const confirmed = await confirm({
      title: "Delete this file?",
      message: `“${file.title}” will be removed for everyone. This can't be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!confirmed) {
      return;
    }

    try {
      await deleteFile(file.id);
      invalidateFileData();
      toast("File deleted.");
    } catch (error) {
      console.error("Failed to delete file", error);
      toast(error.response?.data?.message ?? "Could not delete file.", { tone: "error" });
    }
  }

  async function handleReport(file, reason) {
    await reportFile({ fileId: file.id, reason });
    setReportedIds((currentIds) => {
      const nextIds = new Set(currentIds);
      nextIds.add(file.id);
      localStorage.setItem(reportedStorageKey, JSON.stringify(Array.from(nextIds)));
      return nextIds;
    });
    setReportingFile(null);
    toast("Thanks — a moderator will review this file.");
  }

  if (files.length === 0) {
    return <EmptyState icon={FolderOpen} title="Nothing here yet" description={emptyMessage} action={emptyAction} />;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-canvas shadow-card">
      <ul className="divide-y divide-line">
        {files.map((file) => (
          <FileRow
            key={file.id}
            file={file}
            showSubject={variant !== "subject"}
            isOwner={Boolean(currentUserId) && file.uploadedById === currentUserId}
            isBookmarked={bookmarkedIds.has(file.id)}
            isReported={reportedIds.has(file.id)}
            onPreview={setPreviewFile}
            onOpen={handleOpenFile}
            onToggleBookmark={currentUserId ? toggleBookmark : undefined}
            onReport={setReportingFile}
            onEdit={setEditingFile}
            onDelete={handleDelete}
            highlight={highlight}
          />
        ))}
      </ul>
      {pagination ? <PaginationControls {...pagination} /> : null}
      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} onOpen={handleOpenFile} />
      <EditFileModal file={editingFile} onClose={() => setEditingFile(null)} onSave={handleSave} />
      <ReportFileModal file={reportingFile} onClose={() => setReportingFile(null)} onSubmit={handleReport} />
    </div>
  );
}
