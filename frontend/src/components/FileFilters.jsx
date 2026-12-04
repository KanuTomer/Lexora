import { cx } from "./ui/cx.js";

const filters = [
  { label: "All", value: "all" },
  { label: "Notes", value: "notes" },
  { label: "Assignments", value: "assignment" },
  { label: "Test papers", value: "test-paper" },
  { label: "Syllabus", value: "syllabus" },
];

export default function FileFilters({ activeFilter, onChange }) {
  return (
    <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by type">
      {filters.map((filter) => (
        <button
          key={filter.value}
          className={cx(
            "h-8 shrink-0 rounded-full px-3.5 text-sm font-medium transition-colors",
            activeFilter === filter.value
              ? "bg-brand-700 text-white shadow-sm"
              : "bg-canvas text-muted ring-1 ring-inset ring-line hover:text-ink",
          )}
          type="button"
          aria-pressed={activeFilter === filter.value}
          onClick={() => onChange(filter.value)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}
