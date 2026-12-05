import { CalendarRange } from "lucide-react";
import { useState } from "react";
import Button from "../../components/ui/Button.jsx";
import { Alert, Field, inputClass } from "../../components/ui/Field.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../../components/ui/States.jsx";
import { createAdminSemester } from "../../services/api.js";
import {
  DataTable,
  Panel,
  SelectField,
  cellClass,
  collegeOptions,
  courseOptions,
  useAdminAction,
  useColleges,
  useCourses,
  useSemesters,
} from "./adminShared.jsx";

export default function AdminSemesters() {
  const colleges = useColleges().data;
  const [selection, setSelection] = useState({ collegeId: "", courseId: "" });
  const collegeId = selection.collegeId || colleges[0]?.id || "";
  const courses = useCourses(collegeId).data;
  const courseId = selection.courseId || courses[0]?.id || "";
  const semestersQuery = useSemesters(courseId);
  const semesters = [...semestersQuery.data].sort((a, b) => a.number - b.number);
  const [number, setNumber] = useState("");
  const create = useAdminAction(createAdminSemester, { success: "Semester added.", failure: "Could not add the semester." });

  function handleSubmit(event) {
    event.preventDefault();
    create.mutate({ courseId, number }, { onSuccess: () => setNumber("") });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Semesters" description="The semesters of each course. Subjects are filed under a semester." />

      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          id="semester-college"
          label="College"
          value={collegeId}
          onChange={(value) => setSelection({ collegeId: value, courseId: "" })}
          options={collegeOptions(colleges)}
        />
        <SelectField
          id="semester-course"
          label="Course"
          value={courseId}
          onChange={(value) => setSelection((current) => ({ ...current, collegeId, courseId: value }))}
          options={courseOptions(courses)}
          placeholder={courses.length ? undefined : "No courses yet"}
          disabled={!courses.length}
        />
      </div>

      <Panel title="Add a semester">
        <form className="flex flex-wrap items-end gap-3" onSubmit={handleSubmit}>
          <Field label="Semester number" htmlFor="semester-number" className="w-40">
            <input id="semester-number" className={inputClass} type="number" min="1" required value={number} onChange={(e) => setNumber(e.target.value)} />
          </Field>
          <Button type="submit" disabled={!courseId || create.isPending}>
            Add semester
          </Button>
        </form>
      </Panel>

      {semestersQuery.isError ? <Alert>Failed to load semesters.</Alert> : null}
      {semestersQuery.isLoading ? (
        <ListSkeleton rows={3} />
      ) : semesters.length === 0 ? (
        <EmptyState icon={CalendarRange} title="No semesters yet" description={courseId ? "Add the first semester of this course above." : "Add a course first."} />
      ) : (
        <DataTable columns={["Semester", "Course"]}>
          {semesters.map((semester) => (
            <tr key={semester.id} className="hover:bg-surface/70">
              <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">Semester {semester.number}</td>
              <td className={cellClass}>{semester.course ? `${semester.course.code} · ${semester.course.name}` : "—"}</td>
              <td />
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
