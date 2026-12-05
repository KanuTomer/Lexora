import { useMutation } from "@tanstack/react-query";
import { Building2, BookOpen, GraduationCap, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button.jsx";
import { Alert, Field } from "../../components/ui/Field.jsx";
import { PageHeader, Skeleton } from "../../components/ui/States.jsx";
import { importAdminAcademicData, previewAcademicImport } from "../../services/api.js";
import AdminAnalytics from "./AdminAnalytics.jsx";
import Badge from "../../components/ui/Badge.jsx";
import { Panel, errorMessage, useAdminAction, useColleges } from "./adminShared.jsx";

const sampleImport = `{
  "college": {
    "name": "Gautam Buddha University",
    "slug": "gbu"
  },
  "courses": [
    {
      "name": "B.Tech Computer Science and Engineering",
      "code": "BTECH-CSE",
      "semesters": [
        {
          "number": 4,
          "subjects": [
            { "code": "CS204", "name": "DBMS" },
            { "code": "CS206", "name": "Java" }
          ]
        }
      ]
    }
  ]
}`;

function StatCard({ icon: Icon, label, value, to, isLoading }) {
  return (
    <Link to={to} className="group rounded-xl border border-line bg-canvas p-4 shadow-card transition hover:border-brand-300 hover:shadow-pop">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="mt-3 block text-2xl font-semibold text-ink">{isLoading ? <Skeleton className="h-7 w-10" /> : value}</span>
      <span className="text-sm text-muted group-hover:text-ink">{label}</span>
    </Link>
  );
}

const statusTone = { new: "green", existing: "neutral", renamed: "amber" };

function StatusBadge({ status }) {
  return <Badge tone={statusTone[status]}>{status}</Badge>;
}

function Renamed({ item, name }) {
  return item.status === "renamed" ? <span className="text-xs text-muted"> (now “{item.currentName}”, becomes “{name}”)</span> : null;
}

// What an import would change, before anything is written.
function ImportPreview({ preview }) {
  const { college, courses, totals } = preview;
  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-3 text-sm">
      <p className="text-muted">
        {totals.new} new · {totals.renamed} renamed · {totals.existing} unchanged
      </p>
      <div>
        <StatusBadge status={college.status} /> <span className="font-medium text-ink">{college.name}</span>
        <Renamed item={college} name={college.name} />
      </div>
      <ul className="space-y-3 pl-4">
        {courses.map((course) => (
          <li key={course.code}>
            <StatusBadge status={course.status} />{" "}
            <span className="font-medium text-ink">
              {course.code} · {course.name}
            </span>
            <Renamed item={course} name={course.name} />
            <ul className="mt-1.5 space-y-1.5 pl-4">
              {course.semesters.map((semester) => (
                <li key={semester.number}>
                  <StatusBadge status={semester.status} /> <span className="text-ink">Semester {semester.number}</span>
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 pl-4">
                    {semester.subjects.map((subject) => (
                      <li key={subject.subjectCode}>
                        <StatusBadge status={subject.status} />{" "}
                        <span className="text-muted">
                          {subject.subjectCode} {subject.subjectName}
                        </span>
                        <Renamed item={subject} name={subject.subjectName} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminDashboard() {
  const collegesQuery = useColleges();
  const colleges = collegesQuery.data;
  const sum = (field) => colleges.reduce((total, college) => total + (college._count?.[field] ?? 0), 0);
  const [jsonText, setJsonText] = useState(sampleImport);
  const [parseError, setParseError] = useState("");
  const importData = useAdminAction(importAdminAcademicData, { success: "Import finished.", failure: "Import failed." });
  const preview = useMutation({ mutationFn: previewAcademicImport });
  const summary = importData.data?.summary;

  function parsePayload() {
    setParseError("");
    try {
      return JSON.parse(jsonText);
    } catch (error) {
      setParseError(`That isn't valid JSON: ${error.message}`);
      return null;
    }
  }

  function handleTextChange(event) {
    setJsonText(event.target.value);
    // A preview only describes the text it was made from.
    preview.reset();
    importData.reset();
  }

  function handlePreview(event) {
    event.preventDefault();
    const payload = parsePayload();
    if (payload) preview.mutate(payload);
  }

  function handleImport() {
    const payload = parsePayload();
    if (payload) importData.mutate(payload, { onSuccess: () => preview.reset() });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description="Academic setup and accounts across every college." />

      <AdminAnalytics />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Building2} label="Colleges" value={colleges.length} to="/admin/colleges" isLoading={collegesQuery.isPending} />
        <StatCard icon={GraduationCap} label="Courses" value={sum("courses")} to="/admin/courses" isLoading={collegesQuery.isPending} />
        <StatCard icon={Users} label="Users" value={sum("users")} to="/admin/users" isLoading={collegesQuery.isPending} />
        <StatCard icon={BookOpen} label="Subjects" value="Manage" to="/admin/subjects" />
      </div>

      <Panel title="Bulk import" description="Paste JSON for one college with its courses, semesters and subjects, preview the changes, then import. Entries that already exist are updated, not duplicated.">
        <form className="space-y-3" onSubmit={handlePreview}>
          {parseError ? <Alert>{parseError}</Alert> : null}
          {preview.isError ? <Alert>{errorMessage(preview.error, "Preview failed.")}</Alert> : null}
          {importData.isError ? <Alert>{errorMessage(importData.error, "Import failed.")}</Alert> : null}
          {summary ? (
            <Alert tone="success">
              Imported {summary.courses} courses, {summary.semesters} semesters and {summary.subjects} subjects.
            </Alert>
          ) : null}
          <Field label="Import JSON" htmlFor="import-json">
            <textarea
              id="import-json"
              className="h-72 w-full rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-ink outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              spellCheck="false"
              value={jsonText}
              onChange={handleTextChange}
            />
          </Field>
          {preview.data ? <ImportPreview preview={preview.data} /> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant={preview.data ? "secondary" : "primary"} disabled={preview.isPending || importData.isPending}>
              {preview.isPending ? "Checking…" : "Preview changes"}
            </Button>
            {preview.data ? (
              <Button onClick={handleImport} disabled={importData.isPending}>
                {importData.isPending ? "Importing…" : "Import"}
              </Button>
            ) : null}
          </div>
        </form>
      </Panel>
    </div>
  );
}
