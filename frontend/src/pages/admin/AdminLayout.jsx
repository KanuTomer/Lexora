import { Building2, BookOpen, CalendarRange, GraduationCap, LayoutDashboard, LogOut, ScrollText, ShieldCheck, Users } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import NotificationsMenu from "../../components/NotificationsMenu.jsx";
import ThemeSwitcher from "../../components/ThemeSwitcher.jsx";
import Button from "../../components/ui/Button.jsx";
import { cx } from "../../components/ui/cx.js";
import { useAuth } from "../../context/AuthContext.jsx";

const links = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/colleges", label: "Colleges", icon: Building2 },
  { to: "/admin/courses", label: "Courses", icon: GraduationCap },
  { to: "/admin/semesters", label: "Semesters", icon: CalendarRange },
  { to: "/admin/subjects", label: "Subjects", icon: BookOpen },
  { to: "/admin/moderation", label: "Moderation", icon: ShieldCheck },
  { to: "/admin/audit", label: "Audit log", icon: ScrollText },
];

const linkClass = ({ isActive }) =>
  cx(
    "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    isActive ? "bg-brand-50 text-brand-800" : "text-muted hover:bg-surface hover:text-ink",
  );

export default function AdminLayout() {
  const navigate = useNavigate();
  const { clearSession, currentUser } = useAuth();

  function handleLogout() {
    clearSession();
    navigate("/", { replace: true });
  }

  const nav = links.map(({ to, label, icon: Icon, end }) => (
    <NavLink key={to} to={to} end={end} className={linkClass}>
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </NavLink>
  ));

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur">
        <div className="flex h-16 items-center gap-3 px-4 md:px-6">
          <img className="h-6 dark:invert" src="/lexora.svg" alt="Lexora" />
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">Admin</span>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ThemeSwitcher compact className="sm:hidden" />
            <ThemeSwitcher className="hidden sm:inline-flex" />
            <NotificationsMenu />
            <span className="hidden text-sm text-muted md:inline">@{currentUser?.username ?? "admin"}</span>
            <Button variant="secondary" size="sm" onClick={handleLogout} aria-label="Log out">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
        {/* Below md the sections become a scrollable row of tabs. */}
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none] md:hidden" aria-label="Admin sections">
          {nav}
        </nav>
      </header>
      <div className="flex">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 border-r border-line bg-canvas p-3 md:block">
          <nav className="space-y-1" aria-label="Admin sections">
            {nav}
          </nav>
        </aside>
        <main className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
