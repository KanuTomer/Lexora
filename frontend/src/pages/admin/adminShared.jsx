import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { IconButton } from "../../components/ui/Button.jsx";
import { useFeedback } from "../../components/ui/Feedback.jsx";
import { Field, selectClass } from "../../components/ui/Field.jsx";
import { cx } from "../../components/ui/cx.js";
import { getAdminColleges, getAdminCourses, getAdminPrograms, getAdminSemesters } from "../../services/api.js";

export function errorMessage(error, fallback) {
  return error?.response?.data?.message ?? fallback;
}

// Empty filter values are left out of the request.
export function compactParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value));
}

const noRows = [];

export function useColleges() {
  const query = useQuery({ queryKey: ["admin", "colleges"], queryFn: getAdminColleges });
  return { ...query, data: query.data ?? noRows };
}

export function usePrograms(collegeId) {
  const query = useQuery({
    queryKey: ["admin", "programs", collegeId],
    queryFn: () => getAdminPrograms({ collegeId }),
    enabled: Boolean(collegeId),
  });
  return { ...query, data: query.data ?? noRows };
}

export function useCourses(collegeId) {
  const query = useQuery({
    queryKey: ["admin", "courses", collegeId],
    queryFn: () => getAdminCourses({ collegeId }),
    enabled: Boolean(collegeId),
  });
  return { ...query, data: query.data ?? noRows };
}

export function useSemesters(courseId) {
  const query = useQuery({
    queryKey: ["admin", "semesters", courseId],
    queryFn: () => getAdminSemesters({ courseId }),
    enabled: Boolean(courseId),
  });
  return { ...query, data: query.data ?? noRows };
}

// An admin write: refreshes admin data (and the students' subject list) afterwards and
// reports the outcome as a toast. Pass onSuccess to mutate() for page-specific follow-up.
export function useAdminAction(mutationFn, { success, failure }) {
  const queryClient = useQueryClient();
  const { toast } = useFeedback();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: ["subjects"] });
      if (success) toast(success);
    },
    onError: (error) => {
      console.error(failure, error);
      toast(errorMessage(error, failure), { tone: "error" });
    },
  });
}

export function SelectField({ label, id, value, onChange, options, placeholder, disabled, className }) {
  return (
    <Field label={label} htmlFor={id} className={className}>
      <select id={id} className={selectClass} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export const collegeOptions = (colleges) => colleges.map((college) => ({ value: college.id, label: college.name }));
export const courseOptions = (courses) => courses.map((course) => ({ value: course.id, label: `${course.code} · ${course.name}` }));
export const semesterOptions = (semesters) =>
  [...semesters].sort((a, b) => a.number - b.number).map((semester) => ({ value: semester.id, label: `Semester ${semester.number}` }));

export function Panel({ title, description, children, className }) {
  return (
    <section className={cx("rounded-xl border border-line bg-canvas p-4 shadow-card sm:p-5", className)}>
      {title ? <h2 className="font-semibold text-ink">{title}</h2> : null}
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className={title || description ? "mt-4" : undefined}>{children}</div>
    </section>
  );
}

// A table that scrolls sideways on narrow screens instead of squashing its columns.
export function DataTable({ columns, children }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-canvas shadow-card">
      <table className="min-w-full text-sm">
        <thead className="border-b border-line bg-surface text-left text-xs font-medium uppercase tracking-wide text-muted">
          <tr>
            {columns.map((column) => (
              <th key={column} className="whitespace-nowrap px-4 py-2.5 font-medium">
                {column}
              </th>
            ))}
            <th className="px-4 py-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const cellClass = "whitespace-nowrap px-4 py-3 text-muted";

export function RowActions({ name, onEdit, onDelete }) {
  return (
    <td className="px-2 py-1.5 text-right">
      <div className="inline-flex">
        {onEdit ? (
          <IconButton label={`Edit ${name}`} onClick={onEdit}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        ) : null}
        {onDelete ? (
          <IconButton label={`Delete ${name}`} tone="danger" onClick={onDelete}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        ) : null}
      </div>
    </td>
  );
}
