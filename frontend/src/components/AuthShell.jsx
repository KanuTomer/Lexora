import { Link } from "react-router-dom";

// Layout for login and sign-up: a brand panel on wide screens, the form on the right.
export default function AuthShell({ step, title, description, children, footer }) {
  return (
    <div className="flex min-h-screen bg-surface">
      {/* theme-light keeps this panel in the brand colours in dark mode too. */}
      <aside className="theme-light relative hidden w-5/12 max-w-xl flex-col justify-between overflow-hidden bg-brand-800 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-500/40 blur-3xl" aria-hidden="true" />
        <Link to="/" className="relative w-fit">
          <img className="h-7 invert" src="/lexora.svg" alt="Lexora" />
        </Link>
        <div className="relative">
          <p className="text-3xl font-semibold leading-tight tracking-tight">Notes, assignments and past papers from your own classmates.</p>
          <p className="mt-4 max-w-sm text-white/80">
            Every subject of your programme in one place, kept tidy by moderators from your course.
          </p>
        </div>
        <p className="relative text-sm text-white/70">Made by students, for students.</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 inline-block lg:hidden">
            <img className="h-6 dark:invert" src="/lexora.svg" alt="Lexora" />
          </Link>
          {step ? <p className="text-xs font-medium uppercase tracking-wide text-brand-700">{step}</p> : null}
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {description ? <p className="mt-1.5 text-sm text-muted">{description}</p> : null}
          <div className="mt-6">{children}</div>
          {footer ? <p className="mt-6 text-sm text-muted">{footer}</p> : null}
        </div>
      </main>
    </div>
  );
}
