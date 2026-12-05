import { GraduationCap } from "lucide-react";
import { useState } from "react";
import Button from "../../components/ui/Button.jsx";
import { Alert, Field, inputClass } from "../../components/ui/Field.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../../components/ui/States.jsx";
import { createAdminCourse } from "../../services/api.js";
import { DataTable, Panel, SelectField, cellClass, collegeOptions, useAdminAction, useColleges, useCourses } from "./adminShared.jsx";

export default function AdminCourses() {
  const colleges = useColleges().data;
  const [chosenCollegeId, setCollegeId] = useState("");
  const collegeId = chosenCollegeId || colleges[0]?.id || "";
  const coursesQuery = useCourses(collegeId);
  const courses = coursesQuery.data;
  const [draft, setDraft] = useState({ code: "", name: "" });
  const create = useAdminAction(createAdminCourse, { success: "Course added.", failure: "Could not add the course." });

  function handleSubmit(event) {
    event.preventDefault();
    create.mutate({ ...draft, collegeId }, { onSuccess: () => setDraft({ code: "", name: "" }) });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Courses" description="Degree courses per college. Adding a course also creates its programme for sign-up." />

      <SelectField id="course-college" label="College" className="max-w-sm" value={collegeId} onChange={setCollegeId} options={collegeOptions(colleges)} />

      <Panel title="Add a course">
        <form className="grid gap-4 sm:grid-cols-[12rem_1fr_auto] sm:items-end" onSubmit={handleSubmit}>
          <Field label="Code" htmlFor="course-code">
            <input id="course-code" className={inputClass} placeholder="BTECH-CSE" required value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
          </Field>
          <Field label="Name" htmlFor="course-name">
            <input
              id="course-name"
              className={inputClass}
              placeholder="B.Tech Computer Science and Engineering"
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Button type="submit" disabled={!collegeId || create.isPending}>
            Add course
          </Button>
        </form>
      </Panel>

      {coursesQuery.isError ? <Alert>Failed to load courses.</Alert> : null}
      {coursesQuery.isLoading ? (
        <ListSkeleton rows={3} />
      ) : courses.length === 0 ? (
        <EmptyState icon={GraduationCap} title="No courses yet" description={collegeId ? "Add this college's first course above." : "Add a college first."} />
      ) : (
        <DataTable columns={["Code", "Course", "Semesters"]}>
          {courses.map((course) => (
            <tr key={course.id} className="hover:bg-surface/70">
              <td className={`${cellClass} font-mono text-xs`}>{course.code}</td>
              <td className="px-4 py-3 font-medium text-ink">{course.name}</td>
              <td className={cellClass}>{course.semesters?.length ?? 0}</td>
              <td />
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
