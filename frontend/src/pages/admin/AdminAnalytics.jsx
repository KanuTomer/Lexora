import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert } from "../../components/ui/Field.jsx";
import { Skeleton } from "../../components/ui/States.jsx";
import { getAdminAnalytics } from "../../services/api.js";
import { Panel, errorMessage } from "./adminShared.jsx";

const number = new Intl.NumberFormat("en-IN");
const shortDay = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

function Metric({ label, value, detail }) {
  return (
    <div className="rounded-xl border border-line bg-canvas p-4 shadow-card">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{number.format(value)}</p>
      {detail ? <p className="mt-0.5 text-xs text-muted">{detail}</p> : null}
    </div>
  );
}

// Thirty days of uploads as plain bars; the dates are IST calendar days from the server.
function UploadsChart({ days }) {
  const max = Math.max(1, ...days.map((day) => day.uploads));
  const total = days.reduce((sum, day) => sum + day.uploads, 0);
  const label = (day) => shortDay.format(new Date(`${day.date}T00:00:00Z`));

  return (
    <div>
      <div className="flex h-32 items-end gap-1" role="img" aria-label={`${total} uploads over the last 30 days`}>
        {days.map((day) => (
          <div key={day.date} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t bg-brand-500/80 transition-colors group-hover:bg-brand-600"
              style={{ height: day.uploads ? `${Math.max(6, (day.uploads / max) * 100)}%` : "2px" }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-xs text-canvas group-hover:block">
              {label(day)}: {day.uploads}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted">
        <span>{days.length ? label(days[0]) : ""}</span>
        <span>{days.length ? label(days[days.length - 1]) : ""}</span>
      </div>
    </div>
  );
}

function RankedList({ rows, empty }) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ol className="divide-y divide-line">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
          <span className="min-w-0">
            {row.to ? (
              <Link to={row.to} className="block truncate font-medium text-ink hover:text-brand-700">
                {row.title}
              </Link>
            ) : (
              <span className="block truncate font-medium text-ink">{row.title}</span>
            )}
            <span className="block truncate text-xs text-muted">{row.subtitle}</span>
          </span>
          <span className="shrink-0 tabular-nums text-muted">{row.value}</span>
        </li>
      ))}
    </ol>
  );
}

export default function AdminAnalytics() {
  const analyticsQuery = useQuery({ queryKey: ["admin", "analytics"], queryFn: getAdminAnalytics });
  const analytics = analyticsQuery.data;

  if (analyticsQuery.isError) {
    return <Alert>{errorMessage(analyticsQuery.error, "Could not load usage analytics.")}</Alert>;
  }

  if (!analytics) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((key) => (
          <Skeleton key={key} className="h-24 rounded-xl" />
        ))}
      </div>
    );
  }

  const { users, files, community } = analytics;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Active users (7 days)" value={users.activeLast7Days} detail={`${number.format(users.activeLast30Days)} in 30 days · ${number.format(users.total)} total`} />
        <Metric label="New sign-ups (30 days)" value={users.newLast30Days} />
        <Metric label="Uploads (30 days)" value={files.uploadsLast30Days} detail={`${number.format(files.pending)} waiting for review`} />
        <Metric label="Downloads" value={files.downloads} detail={`${number.format(community.ratings)} ratings · ${number.format(community.comments)} comments`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Uploads per day" description="Last 30 days, IST." className="lg:col-span-3">
          <UploadsChart days={analytics.uploadsByDay} />
        </Panel>
        <Panel title="Most downloaded" className="lg:col-span-2">
          <RankedList
            empty="No approved files yet."
            rows={analytics.topFiles.map((file) => ({
              id: file.id,
              title: file.title,
              subtitle: `${file.subject.subjectCode} · ${file.subject.subjectName}`,
              value: `${number.format(file.downloads)} downloads`,
            }))}
          />
        </Panel>
        <Panel title="Busiest subjects">
          <RankedList
            empty="No approved files yet."
            rows={analytics.topSubjects.map((subject) => ({
              id: subject.id,
              title: subject.subjectName,
              subtitle: `${subject.course.code} · ${subject.subjectCode}`,
              value: `${number.format(subject.files)} files`,
            }))}
          />
        </Panel>
      </div>
    </div>
  );
}
