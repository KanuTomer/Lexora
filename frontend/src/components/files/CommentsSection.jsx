import { useMutation, useQuery } from "@tanstack/react-query";
import { MessageSquare, Reply, Trash2 } from "lucide-react";
import { useState } from "react";
import Avatar from "../Avatar.jsx";
import { formatDate } from "./fileUtils.js";
import Badge from "../ui/Badge.jsx";
import Button, { IconButton } from "../ui/Button.jsx";
import { Alert, inputClass } from "../ui/Field.jsx";
import { useFeedback } from "../ui/Feedback.jsx";
import { EmptyState, Skeleton } from "../ui/States.jsx";
import { cx } from "../ui/cx.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { queryClient } from "../../lib/queryClient.js";
import { addFileComment, deleteComment, getFileComments } from "../../services/api.js";

const MAX_LENGTH = 1000;

function errorMessage(error, fallback) {
  return error?.response?.data?.message ?? fallback;
}

function CommentForm({ onSubmit, isPending, placeholder, submitLabel, autoFocus, onCancel }) {
  const [body, setBody] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    if (await onSubmit(body.trim())) setBody("");
  }

  return (
    <form className="space-y-2" onSubmit={handleSubmit}>
      <textarea
        className={cx(inputClass, "min-h-20 resize-y py-2")}
        value={body}
        maxLength={MAX_LENGTH}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus={autoFocus}
        onChange={(event) => setBody(event.target.value)}
      />
      <div className="flex items-center justify-end gap-2">
        {body.length > MAX_LENGTH * 0.8 ? <span className="mr-auto text-xs text-muted">{MAX_LENGTH - body.length} left</span> : null}
        {onCancel ? (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button size="sm" type="submit" disabled={isPending || !body.trim()}>
          {isPending ? "Posting…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function CommentItem({ comment, canDelete, onDelete, onReply, isReply }) {
  if (!comment.body) {
    return <p className={cx("py-2 text-sm italic text-muted", isReply && "pl-11")}>This comment was deleted.</p>;
  }

  return (
    <div className="flex gap-3 py-2">
      <Avatar user={comment.user} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-medium text-ink">{comment.user?.name || comment.user?.username}</span>
          {comment.user?.role === "moderator" || comment.user?.role === "admin" ? <Badge tone="green">Mod</Badge> : null}
          <span className="text-xs text-muted">{formatDate(comment.createdAt)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">{comment.body}</p>
        <div className="-ml-2 mt-0.5 flex items-center">
          {onReply ? (
            <Button variant="ghost" size="sm" onClick={onReply}>
              <Reply className="h-3.5 w-3.5" aria-hidden="true" />
              Reply
            </Button>
          ) : null}
          {canDelete ? (
            <IconButton label="Delete comment" tone="danger" onClick={() => onDelete(comment)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function CommentsSection({ fileId }) {
  const { currentUser } = useAuth();
  const { toast, confirm } = useFeedback();
  const [replyTo, setReplyTo] = useState(null);
  const [page, setPage] = useState(1);
  const commentsQuery = useQuery({
    queryKey: ["comments", fileId, page],
    queryFn: () => getFileComments(fileId, { page, limit: 20 }),
  });
  const comments = commentsQuery.data?.data ?? [];
  const meta = commentsQuery.data?.meta;
  const isModerator = currentUser?.role === "moderator" || currentUser?.role === "admin";

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["comments", fileId] });
    queryClient.invalidateQueries({ queryKey: ["file", fileId] });
  }

  const add = useMutation({
    mutationFn: (payload) => addFileComment(fileId, payload),
    onSuccess: () => {
      setReplyTo(null);
      refresh();
    },
    onError: (error) => toast(errorMessage(error, "Could not post your comment"), { tone: "error" }),
  });

  const remove = useMutation({
    mutationFn: (comment) => deleteComment(comment.id),
    onSuccess: () => {
      toast("Comment deleted");
      refresh();
    },
    onError: (error) => toast(errorMessage(error, "Could not delete the comment"), { tone: "error" }),
  });

  async function submit(payload) {
    if (!payload.body) return false;
    try {
      await add.mutateAsync(payload);
      return true;
    } catch {
      return false;
    }
  }

  async function handleDelete(comment) {
    const confirmed = await confirm({
      title: "Delete this comment?",
      message: "Its text is removed for everyone. Replies stay in place.",
      confirmLabel: "Delete comment",
      tone: "danger",
    });
    if (confirmed) remove.mutate(comment);
  }

  const canDelete = (comment) => comment.user?.id === currentUser?.id || isModerator;

  return (
    <section className="mt-6 rounded-xl border border-line bg-canvas p-4 shadow-card" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="flex items-center gap-2 text-base font-semibold text-ink">
        <MessageSquare className="h-4 w-4 text-muted" aria-hidden="true" />
        Discussion
        {meta?.total ? <span className="text-sm font-normal text-muted">({meta.total})</span> : null}
      </h2>

      <div className="mt-3">
        <CommentForm
          placeholder="Ask a question or add context for classmates"
          submitLabel="Post comment"
          isPending={add.isPending && !replyTo}
          onSubmit={(body) => submit({ body })}
        />
      </div>

      {commentsQuery.isError ? <Alert className="mt-4">Could not load comments.</Alert> : null}
      {commentsQuery.isPending ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-2/3" />
        </div>
      ) : null}
      {commentsQuery.isSuccess && comments.length === 0 ? (
        <EmptyState className="mt-4" icon={MessageSquare} title="No comments yet" description="Be the first to say whether this helped." />
      ) : null}

      <ul className="mt-3 divide-y divide-line">
        {comments.map((comment) => (
          <li key={comment.id} className="py-1">
            <CommentItem
              comment={comment}
              canDelete={comment.body && canDelete(comment)}
              onDelete={handleDelete}
              onReply={comment.body ? () => setReplyTo(comment.id) : null}
            />
            {comment.replies.length > 0 || replyTo === comment.id ? (
              <div className="ml-11 border-l border-line pl-3">
                {comment.replies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    isReply
                    canDelete={reply.body && canDelete(reply)}
                    onDelete={handleDelete}
                    onReply={reply.body ? () => setReplyTo(comment.id) : null}
                  />
                ))}
                {replyTo === comment.id ? (
                  <div className="py-2">
                    <CommentForm
                      autoFocus
                      placeholder={`Reply to ${comment.user?.name || comment.user?.username || "this comment"}`}
                      submitLabel="Reply"
                      isPending={add.isPending}
                      onCancel={() => setReplyTo(null)}
                      onSubmit={(body) => submit({ body, parentId: comment.id })}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {meta?.totalPages > 1 ? (
        <div className="mt-3 flex items-center justify-between text-sm text-muted">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span>
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button variant="secondary" size="sm" disabled={!meta.hasMore} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      ) : null}
    </section>
  );
}
