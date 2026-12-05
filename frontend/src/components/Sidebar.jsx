import { Bookmark, LayoutDashboard, LifeBuoy, ShieldCheck, Users, X } from "lucide-react";
import { useEffect } from "react";
import { NavLink } from "react-router-dom";
import { useAcademic } from "../context/AcademicContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { IconButton } from "./ui/Button.jsx";
import { selectClass } from "./ui/Field.jsx";
import { Skeleton } from "./ui/States.jsx";
import { cx } from "./ui/cx.js";

function navClass({ isActive }) {
  return cx(
    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    isActive ? "bg-brand-50 text-brand-800" : "text-muted hover:bg-surface hover:text-ink",
  );
}

function SidebarContent() {
  const { currentUser } = useAuth();
  const {
    selectedCourse,
    selectedSemesterId,
    semesters,
    semesterSubjects,
    isLoadingSubjects,
    subjectError,
    setSelectedSemesterId,
  } = useAcademic();

  const links = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
    { to: "/moderators", label: "Moderators", icon: Users },
    ...(currentUser?.role === "moderator" ? [{ to: "/moderation", label: "Moderation", icon: ShieldCheck }] : []),
    { to: "/contact", label: "Contact", icon: LifeBuoy },
  ];

  return (
    <div className="flex flex-col gap-6 px-3 py-4">
      <nav className="space-y-0.5" aria-label="Main">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={navClass}>
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-line pt-5">
        <p className="px-3 text-xs font-semibold uppercase tracking-wide text-muted">Programme</p>
        {isLoadingSubjects ? (
          <Skeleton className="mx-3 mt-2 h-4 w-40" />
        ) : (
          <p className="mt-1 px-3 text-sm font-semibold leading-5 text-ink">{selectedCourse?.name ?? "No programme yet"}</p>
        )}

        <label className="mt-4 block px-3 text-xs font-semibold uppercase tracking-wide text-muted" htmlFor="semester-select">
          Semester
        </label>
        <div className="mt-1.5 px-3">
          <select
            id="semester-select"
            className={cx(selectClass, "h-9")}
            value={selectedSemesterId}
            disabled={semesters.length === 0}
            onChange={(event) => setSelectedSemesterId(event.target.value)}
          >
            {semesters.map((semester) => (
              <option key={semester.id} value={semester.id}>
                Semester {semester.number}
              </option>
            ))}
          </select>
        </div>
      </div>

      <nav aria-label="Subjects">
        <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted">Subjects</p>
        {subjectError ? <p className="px-3 text-sm text-red-600 dark:text-red-400">{subjectError}</p> : null}
        {isLoadingSubjects ? (
          <div className="space-y-2 px-3">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-9" />
            ))}
          </div>
        ) : null}
        <div className="space-y-0.5">
          {semesterSubjects.map((subject) => (
            <NavLink
              key={subject.id}
              to={`/subjects/${subject.id}`}
              className={({ isActive }) =>
                cx(
                  "block rounded-lg px-3 py-2 transition-colors",
                  isActive ? "bg-brand-50 text-brand-800" : "text-ink hover:bg-surface",
                )
              }
            >
              <span className="block font-mono text-[11px] font-medium text-muted">{subject.subjectCode}</span>
              <span className="block truncate text-sm">{subject.subjectName}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

// Fixed column on desktop; slide-in drawer below the md breakpoint.
export default function Sidebar({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-line bg-canvas md:block">
        <SidebarContent />
      </aside>

      <div className={cx("fixed inset-0 z-40 md:hidden", isOpen ? "" : "pointer-events-none")} aria-hidden={!isOpen}>
        <div
          className={cx("absolute inset-0 bg-black/50 transition-opacity", isOpen ? "opacity-100" : "opacity-0")}
          onClick={onClose}
        />
        <aside
          className={cx(
            "absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-canvas shadow-pop transition-transform duration-200",
            isOpen ? "translate-x-0" : "-translate-x-full",
          )}
          aria-label="Navigation"
          inert={isOpen ? undefined : ""}
        >
          <div className="flex h-16 items-center justify-between border-b border-line px-4">
            <img className="h-6 dark:invert" src="/lexora.svg" alt="Lexora" />
            <IconButton label="Close menu" onClick={onClose}>
              <X className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          </div>
          <SidebarContent />
        </aside>
      </div>
    </>
  );
}
