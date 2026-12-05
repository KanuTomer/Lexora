import { cx } from "./cx.js";

// A row of buttons that switches between views of one page (queues, profile tabs).
export default function Tabs({ tabs, value, onChange, label, className }) {
  return (
    <div className={cx("flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_rgb(var(--color-line))]", className)} role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          className={cx(
            "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
            value === tab.value ? "border-brand-600 text-brand-700" : "border-transparent text-muted hover:text-ink",
          )}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
          {tab.count ? (
            <span className="rounded-full bg-surface px-1.5 text-xs text-muted ring-1 ring-inset ring-line">{tab.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
