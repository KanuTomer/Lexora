import { Building2, BookOpen, GraduationCap, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button.jsx";
import { Alert, Field } from "../../components/ui/Field.jsx";
import { PageHeader, Skeleton } from "../../components/ui/States.jsx";
import { importAdminAcademicData } from "../../services/api.js";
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

export default function AdminDashboard() {
  const collegesQuery = useColleges();
  const colleges = collegesQuery.data;
  const sum = (field) => colleges.reduce((total, college) => total + (college._count?.[field] ?? 0), 0);
  const [jsonText, setJsonText] = useState(sampleImport);
  const [parseError, setParseError] = useState("");
  const importData = useAdminAction(importAdminAcademicData, { success: "Import finished.", failure: "Import failed." });
  const summary = importData.data?.summary;

  function handleImport(event) {
    event.preventDefault();
    setParseError("");
    let payload;
    try {
      payload = JSON.parse(jsonText);
    } catch (error) {
      setParseError(`That isn't valid JSON: ${error.message}`);
      return;
    }
    importData.mutate(payload);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" description="Academic setup and accounts across every college." />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Building2} label="Colleges" value={colleges.length} to="/admin/colleges" isLoading={collegesQuery.isPending} />
        <StatCard icon={GraduationCap} label="Courses" value={sum("courses")} to="/admin/courses" isLoading={collegesQuery.isPending} />
        <StatCard icon={Users} label="Users" value={sum("users")} to="/admin/users" isLoading={collegesQuery.isPending} />
        <StatCard icon={BookOpen} label="Subjects" value="Manage" to="/admin/subjects" />
      </div>

      <Panel title="Bulk import" description="Paste JSON to add or update one college with its courses, semesters and subjects. Entries that already exist are updated, not duplicated.">
        <form className="space-y-3" onSubmit={handleImport}>
          {parseError ? <Alert>{parseError}</Alert> : null}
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
              onChange={(event) => setJsonText(event.target.value)}
            />
          </Field>
          <Button type="submit" disabled={importData.isPending}>
            {importData.isPending ? "Importing…" : "Import"}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
