import { Building2 } from "lucide-react";
import { useState } from "react";
import Button from "../../components/ui/Button.jsx";
import { useFeedback } from "../../components/ui/Feedback.jsx";
import { Alert, Field, inputClass } from "../../components/ui/Field.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../../components/ui/States.jsx";
import { createAdminCollege, deleteAdminCollege, updateAdminCollege } from "../../services/api.js";
import { DataTable, Panel, RowActions, cellClass, useAdminAction, useColleges } from "./adminShared.jsx";

const emptyCollege = { name: "", slug: "" };

export default function AdminColleges() {
  const { confirm } = useFeedback();
  const collegesQuery = useColleges();
  const colleges = collegesQuery.data;
  const [draft, setDraft] = useState(emptyCollege);
  const [editingId, setEditingId] = useState("");
  const save = useAdminAction(
    (payload) => (editingId ? updateAdminCollege(editingId, payload) : createAdminCollege(payload)),
    { success: editingId ? "College updated." : "College added.", failure: "Could not save the college." },
  );
  const remove = useAdminAction(deleteAdminCollege, { success: "College deleted.", failure: "Could not delete the college." });

  function resetForm() {
    setEditingId("");
    setDraft(emptyCollege);
  }

  function handleSubmit(event) {
    event.preventDefault();
    save.mutate(draft, { onSuccess: resetForm });
  }

  async function handleDelete(college) {
    const confirmed = await confirm({
      title: "Delete this college?",
      message: `${college.name} and its programmes, courses, semesters and subjects will be removed. Colleges that still have users or files can't be deleted.`,
      confirmLabel: "Delete college",
      tone: "danger",
    });
    if (confirmed) remove.mutate(college.id);
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Colleges" description="Each college is a separate space with its own programmes, courses and students." />

      <Panel title={editingId ? "Edit college" : "Add a college"}>
        <form className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={handleSubmit}>
          <Field label="Name" htmlFor="college-name">
            <input id="college-name" className={inputClass} required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          <Field label="Slug" htmlFor="college-slug" hint="Short id, e.g. gbu. Made from the name if left empty.">
            <input id="college-slug" className={inputClass} value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} />
          </Field>
          <div className="flex gap-2 sm:mb-[1.375rem]">
            {editingId ? (
              <Button variant="secondary" onClick={resetForm}>
                Cancel
              </Button>
            ) : null}
            <Button type="submit" disabled={save.isPending}>
              {editingId ? "Save" : "Add college"}
            </Button>
          </div>
        </form>
      </Panel>

      {collegesQuery.isError ? <Alert>Failed to load colleges.</Alert> : null}
      {collegesQuery.isPending ? (
        <ListSkeleton rows={3} />
      ) : colleges.length === 0 ? (
        <EmptyState icon={Building2} title="No colleges yet" description="Add one above, or import a whole college from the overview page." />
      ) : (
        <DataTable columns={["College", "Slug", "Programmes", "Courses", "Users"]}>
          {colleges.map((college) => (
            <tr key={college.id} className="hover:bg-surface/70">
              <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">{college.name}</td>
              <td className={`${cellClass} font-mono text-xs`}>{college.slug}</td>
              <td className={cellClass}>{college._count?.programs ?? college.programs?.length ?? 0}</td>
              <td className={cellClass}>{college._count?.courses ?? 0}</td>
              <td className={cellClass}>{college._count?.users ?? 0}</td>
              <RowActions
                name={college.name}
                onEdit={() => {
                  setEditingId(college.id);
                  setDraft({ name: college.name ?? "", slug: college.slug ?? "" });
                }}
                onDelete={() => handleDelete(college)}
              />
            </tr>
          ))}
        </DataTable>
      )}
    </div>
  );
}
