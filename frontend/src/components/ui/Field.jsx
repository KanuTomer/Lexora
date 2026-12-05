import { cx } from "./cx.js";

export const inputClass =
  "h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink shadow-sm outline-none transition-colors placeholder:text-muted/70 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:bg-surface";

export const selectClass = cx(inputClass, "pr-8");

// For selects inside toolbars (sort, page size): sized to their content.
export const compactSelectClass =
  "h-8 rounded-lg border border-line bg-canvas pl-2.5 pr-8 text-sm text-ink shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20";

export function Field({ label, htmlFor, hint, error, children, className }) {
  return (
    <div className={className}>
      {label ? (
        <label className="mb-1.5 block text-sm font-medium text-ink" htmlFor={htmlFor}>
          {label}
        </label>
      ) : null}
      {children}
      {error ? <p className="mt-1.5 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
      {!error && hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Alert({ tone = "error", children, className }) {
  const tones = {
    error: "border-red-200 bg-red-50 text-red-700",
    info: "border-brand-200 bg-brand-50 text-brand-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
  };
  return (
    <p className={cx("rounded-lg border px-3 py-2.5 text-sm", tones[tone], className)} role={tone === "error" ? "alert" : undefined}>
      {children}
    </p>
  );
}
