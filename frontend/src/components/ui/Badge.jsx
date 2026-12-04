import { cx } from "./cx.js";

const tones = {
  neutral: "bg-surface text-muted ring-line",
  brand: "bg-brand-50 text-brand-700 ring-brand-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
};

export default function Badge({ tone = "neutral", className, children }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone], className)}>
      {children}
    </span>
  );
}

// One colour per file type, so the type reads at a glance in lists.
export const fileTypeMeta = {
  notes: { label: "Notes", tone: "brand" },
  assignment: { label: "Assignment", tone: "sky" },
  "test-paper": { label: "Test paper", tone: "rose" },
  syllabus: { label: "Syllabus", tone: "green" },
};

export function FileTypeBadge({ type }) {
  const meta = fileTypeMeta[type] ?? { label: type, tone: "neutral" };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
