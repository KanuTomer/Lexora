import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, ScrollText } from "lucide-react";
import { useState } from "react";
import Button, { buttonClass } from "../../components/ui/Button.jsx";
import { Alert } from "../../components/ui/Field.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../../components/ui/States.jsx";
import { getAuditActions, getAuditLogs } from "../../services/api.js";
import { SelectField, compactParams, errorMessage } from "./adminShared.jsx";

const timestamp = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

// "moderation.file.approved" -> "moderation" so the filter can match a whole area.
const areaOf = (action) => action.split(".")[0];

function actorLabel(entry) {
  if (!entry.actorId) return "Automation";
  if (!entry.actor) return "Deleted user";
  return `@${entry.actor.username}`;
}

function metadataSummary(metadata) {
  if (!metadata || typeof metadata !== "object") return "";
  return Object.entries(metadata)
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== "object")
    .map(([key, value]) => `${key}: ${value}`)
    .join(" · ");
}

export default function AdminAudit() {
  const [action, setAction] = useState("");
  const [actorId, setActorId] = useState("");
  const [page, setPage] = useState(1);
  const params = compactParams({ action, actorId, page, limit: 25 });

  const actionsQuery = useQuery({ queryKey: ["admin", "audit-actions"], queryFn: getAuditActions });
  const logsQuery = useQuery({
    queryKey: ["admin", "audit-logs", params],
    queryFn: () => getAuditLogs(params),
    placeholderData: keepPreviousData,
  });

  const actions = actionsQuery.data ?? [];
  const areas = [...new Set(actions.map(areaOf))];
  const actionOptions = [
    ...areas.map((area) => ({ value: `${area}.`, label: `All ${area}` })),
    ...actions.map((value) => ({ value, label: value })),
  ];
  const entries = logsQuery.data?.data ?? [];
  const meta = logsQuery.data?.meta;

  function changeFilter(setter) {
    return (value) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Every admin, moderation and automated change, newest first. Times are in IST."
        actions={
          // A plain link: the session cookie goes with it and the browser saves the file.
          <a
            className={buttonClass({ variant: "secondary", size: "sm" })}
            href={`/api/admin/audit-logs/export?${new URLSearchParams(compactParams({ action, actorId }))}`}
            download
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download CSV
          </a>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SelectField label="Action" id="audit-action" value={action} onChange={changeFilter(setAction)} options={actionOptions} placeholder="All actions" />
        <SelectField
          label="Actor"
          id="audit-actor"
          value={actorId}
          onChange={changeFilter(setActorId)}
          options={[{ value: "automation", label: "Automation only" }]}
          placeholder="Anyone"
        />
      </div>

      {logsQuery.isError ? <Alert>{errorMessage(logsQuery.error, "Could not load the audit log.")}</Alert> : null}

      {logsQuery.isPending ? (
        <ListSkeleton rows={6} />
      ) : entries.length === 0 ? (
        <EmptyState icon={ScrollText} title="No entries" description="Nothing matches these filters yet." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-canvas shadow-card">
          <table className="min-w-full text-sm">
            <thead className="border-b border-line bg-surface text-left text-xs font-medium uppercase tracking-wide text-muted">
              <tr>
                <th className="whitespace-nowrap px-4 py-2.5 font-medium">When</th>
                <th className="whitespace-nowrap px-4 py-2.5 font-medium">Action</th>
                <th className="whitespace-nowrap px-4 py-2.5 font-medium">Actor</th>
                <th className="whitespace-nowrap px-4 py-2.5 font-medium">Target</th>
                <th className="px-4 py-2.5 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {entries.map((entry) => (
                <tr key={entry.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{timestamp.format(new Date(entry.createdAt))}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-ink">{entry.action}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{actorLabel(entry)}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted">{entry.targetId ?? "—"}</td>
                  <td className="min-w-64 px-4 py-3 text-xs text-muted">{metadataSummary(entry.metadata) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3 text-sm text-muted">
          <span>
            {meta.total} entries · page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1 || logsQuery.isFetching} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button variant="secondary" size="sm" disabled={!meta.hasMore || logsQuery.isFetching} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
