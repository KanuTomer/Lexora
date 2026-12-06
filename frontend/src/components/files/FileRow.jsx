import { Download, ExternalLink, Flag, MessageSquare, Pencil, Star, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import FileThumbnail from "./FileThumbnail.jsx";
import Highlight from "../Highlight.jsx";
import { formatBytes, formatDate, formatRating } from "./fileUtils.js";
import Badge, { FileTypeBadge } from "../ui/Badge.jsx";
import { IconButton } from "../ui/Button.jsx";

export default function FileRow({
  file,
  showSubject,
  isOwner,
  isBookmarked,
  isReported,
  onPreview,
  onOpen,
  onToggleBookmark,
  onReport,
  onEdit,
  onDelete,
  highlight,
}) {
  const ownerName = file.uploadedBy?.name || file.uploadedBy?.username || "User";
  const meta = [formatDate(file.updatedAt), formatBytes(file.size)].filter(Boolean);

  const actions = (
    <>
      <IconButton label="Open in new tab" onClick={() => onOpen(file)}>
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </IconButton>
      {onToggleBookmark ? (
        <IconButton
          label={isBookmarked ? "Remove bookmark" : "Bookmark"}
          aria-pressed={isBookmarked}
          className={isBookmarked ? "text-amber-600 hover:text-amber-700" : undefined}
          onClick={() => onToggleBookmark(file)}
        >
          <Star className="h-4 w-4" fill={isBookmarked ? "currentColor" : "none"} aria-hidden="true" />
        </IconButton>
      ) : null}
      {isOwner ? (
        <>
          <IconButton label="Edit file" onClick={() => onEdit(file)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </IconButton>
          <IconButton label="Delete file" tone="danger" onClick={() => onDelete(file)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </>
      ) : null}
      {!isOwner ? (
        <IconButton
          label={isReported ? "Reported" : "Report file"}
          tone="danger"
          disabled={isReported}
          onClick={() => onReport(file)}
        >
          <Flag className="h-4 w-4" fill={isReported ? "currentColor" : "none"} aria-hidden="true" />
        </IconButton>
      ) : null}
    </>
  );

  return (
    <li className="flex gap-3 p-3 transition-colors hover:bg-surface/70 sm:gap-4 sm:px-4">
      <button className="shrink-0 rounded-md" type="button" onClick={() => onPreview(file)} aria-label={`Preview ${file.title}`}>
        <FileThumbnail file={file} className="h-16 w-12" />
      </button>

      <div className="min-w-0 flex-1">
        <button
          className="line-clamp-2 text-left font-medium text-ink hover:text-brand-700"
          type="button"
          onClick={() => onPreview(file)}
        >
          {highlight ? <Highlight text={file.title} query={highlight} /> : file.title}
        </button>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <FileTypeBadge type={file.fileType} />
          {showSubject && file.subject?.subjectCode ? (
            <Badge className="font-mono">{file.subject.subjectCode}</Badge>
          ) : null}
          {file.status === "pending" ? <Badge tone="amber">Pending review</Badge> : null}
          {file.status === "rejected" ? <Badge tone="rose">Rejected</Badge> : null}
          {file.isStale ? <Badge>Stale</Badge> : null}
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {file.uploadedById ? (
            <Link className="font-medium text-ink/80 hover:text-brand-700" to={`/profile/${file.uploadedById}`}>
              {ownerName}
            </Link>
          ) : null}
          {isOwner ? <Badge tone="brand">You</Badge> : null}
          {file.uploadedBy?.role === "moderator" ? <Badge tone="green">Mod</Badge> : null}
          {meta.map((item) => (
            <span key={item} className="before:mr-2 before:content-['·']">
              {item}
            </span>
          ))}
          <span className="inline-flex items-center gap-1 before:mr-1 before:content-['·']" title="Downloads">
            <Download className="h-3 w-3" aria-hidden="true" />
            {file.downloads ?? 0}
          </span>
          {file.ratingCount ? (
            <span className="inline-flex items-center gap-1 before:mr-1 before:content-['·']" title={`Rated ${formatRating(file)} by ${file.ratingCount}`}>
              <Star className="h-3 w-3 fill-amber-400 text-amber-600" aria-hidden="true" />
              {formatRating(file)}
            </span>
          ) : null}
          {file.commentsCount ? (
            <Link
              className="inline-flex items-center gap-1 before:mr-1 before:content-['·'] hover:text-brand-700"
              to={`/files/${file.id}`}
              title={`${file.commentsCount} comments`}
            >
              <MessageSquare className="h-3 w-3" aria-hidden="true" />
              {file.commentsCount}
            </Link>
          ) : null}
        </p>
        {file.status === "rejected" && isOwner ? (
          <p className="mt-1.5 text-xs text-rose-700">
            {file.rejectionReason ? `Rejected by a moderator: ${file.rejectionReason}` : "Rejected by a moderator."}
            <span className="block text-muted">Other students can’t see it.</span>
          </p>
        ) : null}
        {file.status === "pending" && isOwner ? (
          <p className="mt-1.5 text-xs text-muted">Waiting for a moderator. Other students will see it once it’s approved.</p>
        ) : null}
        <div className="-ml-2 mt-1 flex items-center sm:hidden">{actions}</div>
      </div>

      <div className="hidden shrink-0 items-center self-center sm:flex">{actions}</div>
    </li>
  );
}
