import { useQuery } from "@tanstack/react-query";
import { Mail, ShieldCheck } from "lucide-react";
import Avatar from "../components/Avatar.jsx";
import Breadcrumb from "../components/Breadcrumb.jsx";
import { Alert } from "../components/ui/Field.jsx";
import { EmptyState, PageHeader, Skeleton } from "../components/ui/States.jsx";
import { getCourseModerators } from "../services/api.js";

export default function ModeratorsPage() {
  const moderatorsQuery = useQuery({ queryKey: ["moderators"], queryFn: getCourseModerators });
  const moderators = moderatorsQuery.data ?? [];

  return (
    <div>
      <Breadcrumb items={[{ label: "Moderators" }]} />
      <PageHeader
        title="Course moderators"
        description="Moderators review uploads and reports for your course. Write to them about missing subjects or files."
      />

      {moderatorsQuery.isError ? (
        <Alert className="mb-4">{moderatorsQuery.error.response?.data?.message ?? "Failed to load moderators"}</Alert>
      ) : null}

      {moderatorsQuery.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1].map((key) => (
            <Skeleton key={key} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : moderators.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No moderators yet" description="Nobody has been assigned to moderate your course yet." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {moderators.map((moderator) => (
            <li key={moderator.id} className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-4 shadow-card">
              <Avatar user={moderator} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{moderator.name || moderator.username}</p>
                <p className="truncate text-xs text-muted">
                  @{moderator.username}
                  {moderator.program?.name ? ` · ${moderator.program.name}` : ""}
                </p>
                {moderator.email ? (
                  <a className="mt-1 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline" href={`mailto:${moderator.email}`}>
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="truncate">{moderator.email}</span>
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
