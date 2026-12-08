import { useMutation, useQuery } from "@tanstack/react-query";
import { Camera, LogOut, Pencil } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";
import Avatar from "../components/Avatar.jsx";
import Breadcrumb from "../components/Breadcrumb.jsx";
import FileFilters from "../components/FileFilters.jsx";
import FileList from "../components/files/FileList.jsx";
import { formatDate } from "../components/files/fileUtils.js";
import FileSort from "../components/FileSort.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import { useFeedback } from "../components/ui/Feedback.jsx";
import { Alert, Field, compactSelectClass, inputClass, selectClass } from "../components/ui/Field.jsx";
import Modal from "../components/ui/Modal.jsx";
import { ListSkeleton, Skeleton } from "../components/ui/States.jsx";
import Tabs from "../components/ui/Tabs.jsx";
import { useAcademic } from "../context/AcademicContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { emptyPage, paginationProps, useFiles, usePage } from "../hooks/queries.js";
import { useBookmarks } from "../hooks/useBookmarks.js";
import { queryClient } from "../lib/queryClient.js";
import { getColleges, getMe, getPrograms, getUserProfile, signOutOtherSessions, updateMe, uploadAvatar } from "../services/api.js";

const statusOptions = [
  ["", "All statuses"],
  ["approved", "Published"],
  ["pending", "Pending review"],
  ["rejected", "Rejected"],
];

function EditProfileModal({ profile, onClose, onSaved }) {
  const [draft, setDraft] = useState({
    username: profile.username ?? "",
    name: profile.name ?? "",
    email: profile.email ?? "",
    collegeId: profile.collegeId ?? "",
    programId: profile.programId ?? "",
  });
  const colleges = useQuery({ queryKey: ["colleges"], queryFn: getColleges }).data ?? [];
  const programs =
    useQuery({
      queryKey: ["programs", draft.collegeId],
      queryFn: () => getPrograms({ collegeId: draft.collegeId }),
      enabled: Boolean(draft.collegeId),
    }).data ?? [];
  const save = useMutation({ mutationFn: updateMe, onSuccess: onSaved });
  const changesProgramme = draft.collegeId !== (profile.collegeId ?? "") || draft.programId !== (profile.programId ?? "");
  const set = (field) => (event) => setDraft((current) => ({ ...current, [field]: event.target.value }));

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit profile"
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="profile-form" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <form
        id="profile-form"
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate(draft);
        }}
      >
        {save.isError ? <Alert className="sm:col-span-2">{save.error.response?.data?.message ?? "Could not update your profile."}</Alert> : null}
        {changesProgramme && profile.role === "user" ? (
          <Alert tone="warning" className="sm:col-span-2">
            Changing your college or programme makes you a restricted uploader again: your next uploads wait for a moderator.
          </Alert>
        ) : null}
        <Field label="Username" htmlFor="profile-username">
          <input id="profile-username" className={inputClass} value={draft.username} onChange={set("username")} />
        </Field>
        <Field label="Email" htmlFor="profile-email">
          <input id="profile-email" className={inputClass} type="email" value={draft.email} onChange={set("email")} />
        </Field>
        <Field label="Name" htmlFor="profile-name" className="sm:col-span-2">
          <input id="profile-name" className={inputClass} value={draft.name} onChange={set("name")} />
        </Field>
        <Field label="College" htmlFor="profile-college">
          <select
            id="profile-college"
            className={selectClass}
            value={draft.collegeId}
            onChange={(event) => setDraft((current) => ({ ...current, collegeId: event.target.value, programId: "" }))}
          >
            <option value="">Select college</option>
            {colleges.map((college) => (
              <option key={college.id} value={college.id}>
                {college.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Programme" htmlFor="profile-program">
          <select id="profile-program" className={selectClass} value={draft.programId} onChange={set("programId")} disabled={!draft.collegeId}>
            <option value="">{draft.collegeId ? "Select programme" : "Select a college first"}</option>
            {programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name}
              </option>
            ))}
          </select>
        </Field>
      </form>
    </Modal>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-line bg-canvas p-3 shadow-card sm:p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-ink">{value ?? 0}</p>
    </div>
  );
}

export default function Profile() {
  const { id } = useParams();
  const { currentUser, setCurrentUser } = useAuth();
  const { selectedCourse } = useAcademic();
  const { confirm, toast } = useFeedback();
  const viewedUserId = id ?? currentUser?.id;
  const isOwnProfile = Boolean(currentUser?.id && viewedUserId === currentUser.id);
  const [activeView, setActiveView] = useState("uploads");
  const [activeFilter, setActiveFilter] = useState("all");
  const [status, setStatus] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [limit, setLimit] = useState(10);
  const [isEditing, setIsEditing] = useState(false);
  const [page, setPage] = usePage(`${viewedUserId}|${activeFilter}|${status}|${sortBy}|${limit}`);
  const { bookmarkedFiles, isLoadingBookmarks } = useBookmarks();

  const profileKey = ["profile", viewedUserId, isOwnProfile ? "me" : "public"];
  const profileQuery = useQuery({
    queryKey: profileKey,
    queryFn: () => (isOwnProfile ? getMe() : getUserProfile(viewedUserId)),
    enabled: Boolean(viewedUserId),
  });
  const profile = profileQuery.data;

  const uploadsQuery = useFiles(
    {
      uploadedById: viewedUserId,
      page,
      limit,
      fileType: activeFilter === "all" ? undefined : activeFilter,
      status: isOwnProfile && status ? status : undefined,
      sort: sortBy,
    },
    { enabled: Boolean(viewedUserId) && activeView === "uploads" },
  );
  const { data: files, meta } = uploadsQuery.data ?? emptyPage;

  function handleProfileSaved(updatedUser) {
    queryClient.setQueryData(profileKey, (current) => ({ ...current, ...updatedUser }));
    queryClient.invalidateQueries({ queryKey: ["profile"] });
    setCurrentUser((current) => ({ ...current, ...updatedUser }));
  }

  const avatar = useMutation({
    mutationFn: (file) => {
      const formData = new FormData();
      formData.append("avatar", file);
      return uploadAvatar(formData);
    },
    onSuccess: (updatedUser) => {
      handleProfileSaved(updatedUser);
      toast("Profile photo updated.");
    },
    onError: (error) => toast(error.response?.data?.message ?? "Could not upload that photo.", { tone: "error" }),
  });

  const signOutOthers = useMutation({
    mutationFn: signOutOtherSessions,
    onSuccess: () => toast("Signed out of every other device."),
    onError: (error) => toast(error.response?.data?.message ?? "Could not sign out the other devices.", { tone: "error" }),
  });

  async function handleSignOutOthers() {
    const confirmed = await confirm({
      title: "Sign out other devices?",
      message: "Every other browser or device signed in to your account will have to log in again. You stay signed in here.",
      confirmLabel: "Sign out others",
    });
    if (confirmed) signOutOthers.mutate();
  }

  if (profileQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-20 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return <Alert>Failed to load this profile.</Alert>;
  }

  const programme = [profile.college?.name, profile.program?.name].filter(Boolean).join(" · ") || selectedCourse?.name || "Programme not set";

  return (
    <div>
      <Breadcrumb items={[{ label: "Profile" }]} />
      <section className="mb-4 flex flex-col gap-4 rounded-xl border border-line bg-canvas p-4 shadow-card sm:flex-row sm:items-center sm:p-5">
        {isOwnProfile ? (
          <label className="group relative w-fit cursor-pointer rounded-full" title="Change profile photo">
            <Avatar user={profile} size="lg" />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 text-white opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </span>
            {avatar.isPending ? <span className="absolute inset-0 animate-pulse rounded-full bg-canvas/60" /> : null}
            <input
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Change profile photo"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) avatar.mutate(file);
                event.target.value = "";
              }}
            />
          </label>
        ) : (
          <Avatar user={profile} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{profile.name || profile.username}</h1>
          <p className="text-sm text-muted">
            @{profile.username}
            {isOwnProfile && profile.email ? ` · ${profile.email}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 empty:hidden">
            {profile.role === "moderator" ? <Badge tone="green">Moderator</Badge> : null}
            {isOwnProfile && profile.role === "user" ? (
              <Badge tone={profile.uploadPrivilege === "trusted" ? "brand" : "amber"}>
                {profile.uploadPrivilege === "trusted" ? "Trusted uploader" : "Uploads reviewed first"}
              </Badge>
            ) : null}
          </div>
          <p className="mt-2 text-sm text-muted">{programme}</p>
          <p className="text-sm text-muted">Joined {formatDate(profile.createdAt)}</p>
        </div>
        {isOwnProfile ? (
          <div className="flex flex-wrap gap-2 self-start sm:flex-col sm:items-stretch sm:self-center">
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit profile
            </Button>
            <Button variant="ghost" disabled={signOutOthers.isPending} onClick={handleSignOutOthers}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out other devices
            </Button>
          </div>
        ) : null}
      </section>

      <section className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Uploads" value={profile.stats?.uploadsCount} />
        <Stat label="Downloads" value={profile.stats?.totalDownloads} />
        <Stat label="Bookmarks" value={profile.stats?.bookmarksCount} />
      </section>

      <Tabs
        className="mb-4"
        label="Profile sections"
        tabs={isOwnProfile ? [{ value: "uploads", label: "Uploads" }, { value: "bookmarks", label: "Bookmarks" }] : [{ value: "uploads", label: "Uploads" }]}
        value={activeView}
        onChange={setActiveView}
      />

      {activeView === "uploads" ? (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <FileFilters activeFilter={activeFilter} onChange={setActiveFilter} />
            <div className="flex flex-wrap items-center gap-3">
              {isOwnProfile ? (
                <label className="flex items-center gap-2 text-sm text-muted">
                  Status
                  <select className={compactSelectClass} value={status} onChange={(event) => setStatus(event.target.value)}>
                    {statusOptions.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <FileSort value={sortBy} onChange={setSortBy} />
            </div>
          </div>
          {uploadsQuery.isError ? <Alert className="mb-4">Failed to load files.</Alert> : null}
          {uploadsQuery.isLoading ? (
            <ListSkeleton />
          ) : (
            <FileList
              files={files}
              emptyMessage={isOwnProfile ? "You haven't uploaded anything that matches." : "No uploads yet."}
              emptyAction={isOwnProfile ? <Button to="/upload" size="sm">Upload a file</Button> : undefined}
              pagination={paginationProps(meta, setPage, setLimit)}
            />
          )}
        </>
      ) : isLoadingBookmarks ? (
        <ListSkeleton />
      ) : (
        <FileList files={bookmarkedFiles} emptyMessage="Star a file from any list to keep it here." />
      )}

      {isEditing ? (
        <EditProfileModal
          profile={profile}
          onClose={() => setIsEditing(false)}
          onSaved={(updatedUser) => {
            handleProfileSaved(updatedUser);
            setIsEditing(false);
            toast("Profile updated.");
          }}
        />
      ) : null}
    </div>
  );
}
