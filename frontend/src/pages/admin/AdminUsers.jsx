import { useQuery } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import { useState } from "react";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { useFeedback } from "../../components/ui/Feedback.jsx";
import { Alert, Field, inputClass } from "../../components/ui/Field.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { EmptyState, ListSkeleton, PageHeader } from "../../components/ui/States.jsx";
import { createAdminUser, deleteAdminUser, getAdminUsers, updateAdminUser } from "../../services/api.js";
import {
  DataTable,
  RowActions,
  SelectField,
  cellClass,
  collegeOptions,
  compactParams,
  useAdminAction,
  useColleges,
  usePrograms,
} from "./adminShared.jsx";

const roleOptions = ["user", "moderator", "admin"].map((role) => ({ value: role, label: role }));
const privilegeOptions = ["restricted", "trusted"].map((value) => ({ value, label: value }));
const programOptions = (programs) => programs.map((program) => ({ value: program.id, label: program.name }));
const roleTone = { admin: "rose", moderator: "green", user: "neutral" };

function UserFormModal({ user, defaultCollegeId, colleges, onClose }) {
  const isEditing = Boolean(user.id);
  const [draft, setDraft] = useState({
    username: user.username ?? "",
    name: user.name ?? "",
    email: user.email ?? "",
    password: "",
    role: user.role ?? "user",
    uploadPrivilege: user.uploadPrivilege ?? "restricted",
    collegeId: user.collegeId ?? defaultCollegeId ?? "",
    programId: user.programId ?? "",
  });
  const programs = usePrograms(draft.collegeId).data;
  const save = useAdminAction(
    (payload) => (isEditing ? updateAdminUser(user.id, payload) : createAdminUser(payload)),
    { success: isEditing ? "User updated." : "User created.", failure: "Could not save the user." },
  );
  const set = (field) => (value) => setDraft((current) => ({ ...current, [field]: value }));

  function handleSubmit(event) {
    event.preventDefault();
    const payload = { ...draft };
    if (!payload.password) delete payload.password;
    save.mutate(payload, { onSuccess: onClose });
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isEditing ? `Edit @${user.username}` : "Add user"}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" disabled={save.isPending}>
            {save.isPending ? "Saving…" : isEditing ? "Save changes" : "Add user"}
          </Button>
        </>
      }
    >
      <form id="user-form" className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        {save.isError ? <Alert className="sm:col-span-2">{save.error.response?.data?.message ?? "Could not save the user."}</Alert> : null}
        <Field label="Username" htmlFor="user-username">
          <input id="user-username" className={inputClass} required value={draft.username} onChange={(e) => set("username")(e.target.value)} />
        </Field>
        <Field label="Name" htmlFor="user-name">
          <input id="user-name" className={inputClass} value={draft.name} onChange={(e) => set("name")(e.target.value)} />
        </Field>
        <Field label="Email" htmlFor="user-email">
          <input id="user-email" className={inputClass} type="email" required value={draft.email} onChange={(e) => set("email")(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="user-password" hint={isEditing ? "Leave empty to keep the current password." : undefined}>
          <input
            id="user-password"
            className={inputClass}
            type="password"
            autoComplete="new-password"
            required={!isEditing}
            value={draft.password}
            onChange={(e) => set("password")(e.target.value)}
          />
        </Field>
        <SelectField
          id="user-college"
          label="College"
          value={draft.collegeId}
          onChange={(value) => setDraft((current) => ({ ...current, collegeId: value, programId: "" }))}
          options={collegeOptions(colleges)}
          placeholder="No college"
        />
        <SelectField
          id="user-program"
          label="Programme"
          value={draft.programId}
          onChange={set("programId")}
          options={programOptions(programs)}
          placeholder={draft.collegeId ? "No programme" : "Pick a college first"}
          disabled={!draft.collegeId}
        />
        <SelectField id="user-role" label="Role" value={draft.role} onChange={set("role")} options={roleOptions} />
        <SelectField id="user-privilege" label="Upload privilege" value={draft.uploadPrivilege} onChange={set("uploadPrivilege")} options={privilegeOptions} />
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  const { confirm } = useFeedback();
  const [filters, setFilters] = useState({ collegeId: "", programId: "", role: "", uploadPrivilege: "" });
  const [editingUser, setEditingUser] = useState(null);
  const colleges = useColleges().data;
  // Show the first college until one is picked: the API lists users per college.
  const collegeId = filters.collegeId || colleges[0]?.id || "";
  const programs = usePrograms(collegeId).data;
  const params = compactParams({ ...filters, collegeId });
  const usersQuery = useQuery({
    queryKey: ["admin", "users", params],
    queryFn: () => getAdminUsers(params),
    enabled: Boolean(collegeId),
  });
  const users = usersQuery.data ?? [];
  const remove = useAdminAction(deleteAdminUser, { success: "User deleted.", failure: "Could not delete the user." });
  const setFilter = (field) => (value) => setFilters((current) => ({ ...current, [field]: value }));

  async function handleDelete(user) {
    const confirmed = await confirm({
      title: "Delete this user?",
      message: `@${user.username} will lose access. Their uploads stay up, credited to a deleted user.`,
      confirmLabel: "Delete user",
      tone: "danger",
    });
    if (confirmed) remove.mutate(user.id);
  }

  return (
    <div>
      <PageHeader
        title="Users"
        description="Accounts per college: roles, programmes and upload privileges."
        actions={
          <Button onClick={() => setEditingUser({})}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add user
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField
          id="filter-college"
          label="College"
          value={collegeId}
          onChange={(value) => setFilters((current) => ({ ...current, collegeId: value, programId: "" }))}
          options={collegeOptions(colleges)}
        />
        <SelectField id="filter-program" label="Programme" value={filters.programId} onChange={setFilter("programId")} options={programOptions(programs)} placeholder="All programmes" />
        <SelectField id="filter-role" label="Role" value={filters.role} onChange={setFilter("role")} options={roleOptions} placeholder="All roles" />
        <SelectField id="filter-privilege" label="Upload privilege" value={filters.uploadPrivilege} onChange={setFilter("uploadPrivilege")} options={privilegeOptions} placeholder="All" />
      </div>

      {usersQuery.isError ? <Alert className="mb-4">Failed to load users.</Alert> : null}
      {usersQuery.isLoading ? (
        <ListSkeleton rows={3} />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No users here" description={collegeId ? "No accounts match these filters." : "Add a college first."} />
      ) : (
        <DataTable columns={["User", "Programme", "Role", "Uploads"]}>
          {users.map((user) => (
            <tr key={user.id} className="hover:bg-surface/70">
              <td className="px-4 py-3">
                <p className="font-medium text-ink">{user.name || user.username}</p>
                <p className="text-xs text-muted">
                  @{user.username} · {user.email}
                </p>
              </td>
              <td className={cellClass}>{user.program?.name ?? "—"}</td>
              <td className="px-4 py-3">
                <Badge tone={roleTone[user.role] ?? "neutral"}>{user.role}</Badge>
              </td>
              <td className="px-4 py-3">
                <Badge tone={user.uploadPrivilege === "trusted" ? "brand" : "amber"}>{user.uploadPrivilege}</Badge>
              </td>
              <RowActions name={user.username} onEdit={() => setEditingUser(user)} onDelete={() => handleDelete(user)} />
            </tr>
          ))}
        </DataTable>
      )}

      {editingUser ? (
        <UserFormModal
          key={editingUser.id ?? "new"}
          user={editingUser}
          defaultCollegeId={collegeId}
          colleges={colleges}
          onClose={() => setEditingUser(null)}
        />
      ) : null}
    </div>
  );
}
