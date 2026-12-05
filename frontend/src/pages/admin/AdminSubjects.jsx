import { useQuery } from "@tanstack/react-query";
import { BookOpen, Plus } from "lucide-react";
import { useState } from "react";
import Button from "../../components/ui/Button.jsx";
import { useFeedback } from "../../components/ui/Feedback.jsx";
import { Alert, Field, inputClass } from "../../components/ui/Field.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../../components/ui/States.jsx";
import { createAdminSubject, deleteAdminSubject, getAdminSubjects, updateAdminSubject } from "../../services/api.js";
import {
  DataTable,
  RowActions,
  SelectField,
  cellClass,
  collegeOptions,
  compactParams,
  courseOptions,
  semesterOptions,
  useAdminAction,
  useColleges,
  useCourses,
  useSemesters,
} from "./adminShared.jsx";

function SubjectFormModal({ subject, collegeId, courses, defaults, onClose }) {
  const isEditing = Boolean(subject.id);
  const [draft, setDraft] = useState({
    subjectCode: subject.subjectCode ?? "",
    subjectName: subject.subjectName ?? "",
    courseId: subject.courseId ?? defaults.courseId ?? "",
    semesterId: subject.semesterId ?? defaults.semesterId ?? "",
  });
  const semesters = useSemesters(draft.courseId).data;
  const save = useAdminAction(
    (payload) => (isEditing ? updateAdminSubject(subject.id, payload) : createAdminSubject(payload)),
    { success: isEditing ? "Subject updated." : "Subject added.", failure: "Could not save the subject." },
  );

  function handleSubmit(event) {
    event.preventDefault();
    save.mutate({ ...draft, collegeId }, { onSuccess: onClose });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isEditing ? `Edit ${subject.subjectCode}` : "Add subject"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="subject-form" disabled={save.isPending}>
            {save.isPending ? "Saving…" : isEditing ? "Save changes" : "Add subject"}
          </Button>
        </>
      }
    >
      <form id="subject-form" className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        {save.isError ? <Alert className="sm:col-span-2">{save.error.response?.data?.message ?? "Could not save the subject."}</Alert> : null}
        <SelectField
          id="subject-course"
          label="Course"
          value={draft.courseId}
          onChange={(value) => setDraft((current) => ({ ...current, courseId: value, semesterId: "" }))}
          options={courseOptions(courses)}
          placeholder="Select course"
        />
        <SelectField
          id="subject-semester"
          label="Semester"
          value={draft.semesterId}
          onChange={(value) => setDraft((current) => ({ ...current, semesterId: value }))}
          options={semesterOptions(semesters)}
          placeholder="Select semester"
          disabled={!draft.courseId}
        />
        <Field label="Code" htmlFor="subject-code">
          <input id="subject-code" className={inputClass} placeholder="CS204" required value={draft.subjectCode} onChange={(e) => setDraft({ ...draft, subjectCode: e.target.value })} />
        </Field>
        <Field label="Name" htmlFor="subject-name">
          <input id="subject-name" className={inputClass} placeholder="Database Management Systems" required value={draft.subjectName} onChange={(e) => setDraft({ ...draft, subjectName: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}

export default function AdminSubjects() {
  const { confirm } = useFeedback();
  const colleges = useColleges().data;
  const [filters, setFilters] = useState({ collegeId: "", courseId: "", semesterId: "" });
  const collegeId = filters.collegeId || colleges[0]?.id || "";
  const courses = useCourses(collegeId).data;
  const semesters = useSemesters(filters.courseId).data;
  const params = compactParams({ ...filters, collegeId });
  const subjectsQuery = useQuery({
    queryKey: ["admin", "subjects", params],
    queryFn: () => getAdminSubjects(params),
    enabled: Boolean(collegeId),
  });
  const subjects = subjectsQuery.data ?? [];
  const [editingSubject, setEditingSubject] = useState(null);
  const remove = useAdminAction(deleteAdminSubject, { success: "Subject deleted.", failure: "Could not delete the subject." });

  async function handleDelete(subject) {
    const confirmed = await confirm({
      title: "Delete this subject?",
      message: `${subject.subjectCode} · ${subject.subjectName} will be removed. Subjects that still have files can't be deleted.`,
      confirmLabel: "Delete subject",
      tone: "danger",
    });
    if (confirmed) remove.mutate(subject.id);
  }

  return (
    <div>
      <PageHeader
        title="Subjects"
        description="Subjects per course and semester. Students see the subjects of their own programme."
        actions={
          <Button onClick={() => setEditingSubject({})} disabled={!collegeId}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add subject
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SelectField
          id="subjects-college"
          label="College"
          value={collegeId}
          onChange={(value) => setFilters({ collegeId: value, courseId: "", semesterId: "" })}
          options={collegeOptions(colleges)}
        />
        <SelectField
          id="subjects-course"
          label="Course"
          value={filters.courseId}
          onChange={(value) => setFilters((current) => ({ ...current, collegeId, courseId: value, semesterId: "" }))}
          options={courseOptions(courses)}
          placeholder="All courses"
        />
        <SelectField
          id="subjects-semester"
          label="Semester"
          value={filters.semesterId}
          onChange={(value) => setFilters((current) => ({ ...current, collegeId, semesterId: value }))}
          options={semesterOptions(semesters)}
          placeholder={filters.courseId ? "All semesters" : "Pick a course first"}
          disabled={!filters.courseId}
        />
      </div>

      {subjectsQuery.isError ? <Alert className="mb-4">Failed to load subjects.</Alert> : null}
      {subjectsQuery.isLoading ? (
        <ListSkeleton rows={3} />
      ) : subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="No subjects here" description={collegeId ? "Add one, or import a whole course from the overview page." : "Add a college first."} />
      ) : (
        <DataTable columns={["Code", "Subject", "Course", "Semester", "Files"]}>
          {subjects.map((subject) => (
            <tr key={subject.id} className="hover:bg-surface/70">
              <td className={`${cellClass} font-mono text-xs`}>{subject.subjectCode}</td>
              <td className="px-4 py-3 font-medium text-ink">{subject.subjectName}</td>
              <td className={cellClass}>{subject.course?.code ?? "—"}</td>
              <td className={cellClass}>{subject.semester ? `Semester ${subject.semester.number}` : "—"}</td>
              <td className={cellClass}>{subject._count?.files ?? 0}</td>
              <RowActions name={subject.subjectCode} onEdit={() => setEditingSubject(subject)} onDelete={() => handleDelete(subject)} />
            </tr>
          ))}
        </DataTable>
      )}

      {editingSubject ? (
        <SubjectFormModal
          key={editingSubject.id ?? "new"}
          subject={editingSubject}
          collegeId={collegeId}
          courses={courses}
          defaults={filters}
          onClose={() => setEditingSubject(null)}
        />
      ) : null}
    </div>
  );
}
