import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, EyeOff, Flag, Trash2, Users, X } from "lucide-react";
import { useState } from "react";
import Avatar from "../components/Avatar.jsx";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileFilters from "../components/FileFilters.jsx";
import { FilePreviewModal } from "../components/files/FileModals.jsx";
import FileThumbnail from "../components/files/FileThumbnail.jsx";
import { formatDate } from "../components/files/fileUtils.js";
import PaginationControls from "../components/PaginationControls.jsx";
import Badge, { FileTypeBadge } from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import { useFeedback } from "../components/ui/Feedback.jsx";
import { Alert, Field, compactSelectClass, inputClass } from "../components/ui/Field.jsx";
import Modal from "../components/ui/Modal.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../components/ui/States.jsx";
import Tabs from "../components/ui/Tabs.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { emptyPage, paginationProps, usePage } from "../hooks/queries.js";
import { invalidateFileData } from "../lib/queryClient.js";
import {
  approveModerationFile,
  deleteModerationFile,
  getModerationFiles,
  getModerationUsers,
  getReportedModerationFiles,
  getStaleModerationFiles,
  ignoreModerationFile,
  keepModerationFile,
  rejectModerationFile,
  updateModerationUserPrivilege,
} from "../services/api.js";

const queues = [
  { value: "reported", label: "Reported", fetch: getReportedModerationFiles, empty: "No open reports. Nice." },
  { value: "pending", label: "Pending", fetch: getModerationFiles, empty: "No uploads are waiting for review." },
  { value: "stale", label: "Stale", fetch: getStaleModerationFiles, empty: "No stale files to look at." },
  { value: "users", label: "Uploaders" },
];

const sortOptions = {
  reported: [
    ["reports", "Most reports"],
    ["recent", "Recent"],
  ],
  pending: [
    ["oldest", "Waiting longest"],
    ["recent", "Recent"],
  ],
  default: [
    ["recent", "Recent"],
    ["downloads", "Most downloaded"],
  ],
};

// A moderation write: toast on success or failure, then refresh queues and file lists.
function useModerationAction(mutationFn, success, failure) {
  const { toast } = useFeedback();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      invalidateFileData();
      toast(success);
    },
    onError: (error) => {
      console.error(failure, error);
      toast(error.response?.data?.message ?? failure, { tone: "error" });
    },
  });
}

function RejectModal({ file, onClose, onSubmit, isSubmitting }) {
  const [reason, setReason] = useState("");

  return (
    <Modal
      open={Boolean(file)}
      onClose={onClose}
      title="Reject this file?"
      description={file?.title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form="reject-form" disabled={isSubmitting}>
            Reject
          </Button>
        </>
      }
    >
      <form
        id="reject-form"
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(reason);
        }}
      >
        <p className="text-sm text-muted">The file is hidden from students. The uploader sees it marked as rejected, with your reason.</p>
        <Field label="Reason for the uploader" htmlFor="reject-reason" hint="Optional, but it helps them upload it properly next time.">
          <textarea
            id="reject-reason"
            className={`${inputClass} h-24 py-2`}
            maxLength={300}
            placeholder="e.g. Wrong subject: this belongs in CS206"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
      </form>
    </Modal>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Pending uploads are never approved automatically, so show how long each has waited.
function waitingLabel(file) {
  const days = Math.floor((Date.now() - new Date(file.createdAt).getTime()) / DAY_MS);
  return days >= 1 ? `Waiting ${days} ${days === 1 ? "day" : "days"}` : "Pending review";
}

function QueueItem({ file, queue, onPreview, onApprove, onReject, onDelete, onIgnore, onKeep }) {
  return (
    <li className="flex gap-3 p-3 sm:gap-4 sm:px-4">
      <button className="shrink-0 rounded-md" type="button" onClick={() => onPreview(file)} aria-label={`Preview ${file.title}`}>
        <FileThumbnail file={file} className="h-16 w-12" />
      </button>
      <div className="min-w-0 flex-1">
        <button className="line-clamp-2 text-left font-medium text-ink hover:text-brand-700" type="button" onClick={() => onPreview(file)}>
          {file.title}
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <FileTypeBadge type={file.fileType} />
          {file.subject?.subjectCode ? <Badge className="font-mono">{file.subject.subjectCode}</Badge> : null}
          {file.status === "pending" ? <Badge tone="amber">{waitingLabel(file)}</Badge> : null}
          {file.isStale ? <Badge>Stale</Badge> : null}
          {file.reportsCount ? (
            <Badge tone="rose">
              <Flag className="mr-1 h-3 w-3" aria-hidden="true" />
              {file.reportsCount} {file.reportsCount === 1 ? "report" : "reports"}
            </Badge>
          ) : null}
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {file.uploadedBy?.name || file.uploadedBy?.username || "Unknown user"} · {formatDate(file.createdAt ?? file.updatedAt)}
        </p>
        {queue === "reported" && file.reportReasons?.length ? (
          <p className="mt-1 text-xs text-muted">
            <span className="font-medium text-ink">Reasons:</span> {file.reportReasons.slice(0, 3).join(", ")}
          </p>
        ) : null}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => onApprove(file)}>
            <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            Approve
          </Button>
          {queue === "reported" ? (
            <Button size="sm" variant="secondary" onClick={() => onIgnore(file)}>
              <EyeOff className="h-4 w-4" aria-hidden="true" />
              Dismiss reports
            </Button>
          ) : null}
          {queue === "stale" ? (
            <Button size="sm" variant="secondary" onClick={() => onKeep(file)}>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Keep
            </Button>
          ) : null}
          {queue !== "stale" ? (
            <Button size="sm" variant="secondary" onClick={() => onReject(file)}>
              <X className="h-4 w-4 text-rose-600" aria-hidden="true" />
              Reject
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400" onClick={() => onDelete(file)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>
    </li>
  );
}

function UploaderList() {
  const usersQuery = useQuery({ queryKey: ["moderation", "users"], queryFn: getModerationUsers });
  const users = usersQuery.data ?? [];
  const togglePrivilege = useModerationAction(
    (user) => updateModerationUserPrivilege(user.id, user.uploadPrivilege === "trusted" ? "restricted" : "trusted"),
    "Upload privilege updated.",
    "Could not change the upload privilege.",
  );

  if (usersQuery.isPending) return <ListSkeleton rows={3} />;
  if (usersQuery.isError) return <Alert>Failed to load uploaders.</Alert>;
  if (users.length === 0) return <EmptyState icon={Users} title="No students yet" description="Students of your course appear here once they sign up." />;

  return (
    <>
      <p className="mb-3 text-sm text-muted">Trusted uploaders publish straight away; uploads from restricted ones wait in the Pending queue. Restricted uploaders become trusted automatically after 3 approved uploads, if none of their files is reported and none was rejected in the last 30 days.</p>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-canvas shadow-card">
        {users.map((user) => (
          <li key={user.id} className="flex flex-wrap items-center gap-3 p-3 sm:px-4">
            <Avatar user={user} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink">{user.name || user.username}</p>
              <p className="truncate text-xs text-muted">
                @{user.username}
                {user.program?.name ? ` · ${user.program.name}` : ""}
              </p>
            </div>
            {user.role === "user" ? (
              <>
                <Badge tone={user.uploadPrivilege === "trusted" ? "brand" : "amber"}>{user.uploadPrivilege}</Badge>
                <Button size="sm" variant="secondary" disabled={togglePrivilege.isPending} onClick={() => togglePrivilege.mutate(user)}>
                  Make {user.uploadPrivilege === "trusted" ? "restricted" : "trusted"}
                </Button>
              </>
            ) : (
              <Badge tone="green">{user.role}</Badge>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function ModerationPanel() {
  const { confirm } = useFeedback();
  const [queue, setQueue] = useState("reported");
  const [activeFilter, setActiveFilter] = useState("all");
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === "admin";
  const [sorts, setSorts] = useState({ reported: "reports", pending: "oldest" });
  const [limit, setLimit] = useState(10);
  const [previewFile, setPreviewFile] = useState(null);
  const [rejectingFile, setRejectingFile] = useState(null);
  const sortBy = sorts[queue] ?? "recent";
  const [page, setPage] = usePage(`${queue}|${activeFilter}|${sortBy}|${limit}`);
  const activeQueue = queues.find((item) => item.value === queue);
  const params = { page, limit, fileType: activeFilter === "all" ? undefined : activeFilter, sort: sortBy };

  const filesQuery = useQuery({
    queryKey: ["moderation", queue, params],
    queryFn: ({ signal }) => activeQueue.fetch(params, { signal }),
    placeholderData: keepPreviousData,
    enabled: queue !== "users",
  });
  const { data: files, meta } = filesQuery.data ?? emptyPage;

  const approve = useModerationAction((file) => approveModerationFile(file.id), "File approved.", "Could not approve the file.");
  const remove = useModerationAction((file) => deleteModerationFile(file.id), "File deleted.", "Could not delete the file.");
  const ignore = useModerationAction((file) => ignoreModerationFile(file.id), "Reports dismissed.", "Could not dismiss the reports.");
  const keep = useModerationAction((file) => keepModerationFile(file.id), "File kept.", "Could not keep the file.");
  const reject = useModerationAction(
    ({ file, reason }) => rejectModerationFile(file.id, reason),
    "File rejected. The uploader can see why.",
    "Could not reject the file.",
  );

  async function handleDelete(file) {
    const confirmed = await confirm({
      title: "Delete this file?",
      message: `“${file.title}” will be removed from Lexora for everyone, including the uploader. This can't be undone.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (confirmed) remove.mutate(file);
  }

  return (
    <div>
      <Breadcrumb items={[{ label: "Moderation" }]} home={isAdmin ? { to: "/admin", label: "Admin" } : undefined} />
      <PageHeader
        title="Moderation"
        description={
          isAdmin
            ? "Review reports and new uploads across every college, and decide who can publish directly."
            : "Review reports and new uploads for your course, and decide who can publish directly."
        }
      />

      <Tabs
        className="mb-4"
        label="Moderation queues"
        tabs={queues}
        value={queue}
        onChange={setQueue}
      />

      {queue === "users" ? (
        <UploaderList />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <FileFilters activeFilter={activeFilter} onChange={setActiveFilter} />
            <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
              Sort
              <select
                className={compactSelectClass}
                value={sortBy}
                onChange={(event) => setSorts((current) => ({ ...current, [queue]: event.target.value }))}
              >
                {(sortOptions[queue] ?? sortOptions.default).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {filesQuery.isError ? <Alert className="mb-4">Failed to load this queue.</Alert> : null}
          {filesQuery.isLoading ? (
            <ListSkeleton />
          ) : files.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All clear" description={activeQueue.empty} />
          ) : (
            <div className="overflow-hidden rounded-xl border border-line bg-canvas shadow-card">
              <ul className="divide-y divide-line">
                {files.map((file) => (
                  <QueueItem
                    key={file.id}
                    file={file}
                    queue={queue}
                    onPreview={setPreviewFile}
                    onApprove={approve.mutate}
                    onReject={setRejectingFile}
                    onDelete={handleDelete}
                    onIgnore={ignore.mutate}
                    onKeep={keep.mutate}
                  />
                ))}
              </ul>
              <PaginationControls {...paginationProps(meta, setPage, setLimit)} />
            </div>
          )}
        </>
      )}

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onOpen={(file) => window.open(file.fileUrl, "_blank", "noopener,noreferrer")}
      />
      <RejectModal
        key={rejectingFile?.id ?? "none"}
        file={rejectingFile}
        isSubmitting={reject.isPending}
        onClose={() => setRejectingFile(null)}
        onSubmit={(reason) => reject.mutate({ file: rejectingFile, reason }, { onSuccess: () => setRejectingFile(null) })}
      />
    </div>
  );
}
