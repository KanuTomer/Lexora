import { ChevronLeft, ChevronRight } from "lucide-react";
import { compactSelectClass } from "./ui/Field.jsx";
import { cx } from "./ui/cx.js";

// First, last, and the pages around the current one; gaps become an ellipsis.
function visiblePages(page, totalPages) {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((value) => value >= 1 && value <= totalPages).sort((a, b) => a - b);
  return sorted.flatMap((value, index) => (index > 0 && value - sorted[index - 1] > 1 ? ["gap", value] : [value]));
}

const pageButton = "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm transition-colors";

export default function PaginationControls({ page, limit, totalPages, total, onPageChange, onLimitChange }) {
  if (total <= limit) {
    return null;
  }

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface/60 px-4 py-2.5 text-sm text-muted">
      <div className="flex items-center gap-3">
        <span>
          {start}–{end} of {total}
        </span>
        <label className="hidden items-center gap-2 sm:flex">
          Per page
          <select
            className={compactSelectClass}
            value={limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </label>
      </div>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button
          className={cx(pageButton, "text-ink hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40")}
          type="button"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        {visiblePages(page, totalPages).map((item, index) =>
          item === "gap" ? (
            <span key={`gap-${index}`} className="px-1" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={item}
              className={cx(pageButton, item === page ? "bg-brand-700 font-medium text-white" : "text-ink hover:bg-canvas")}
              type="button"
              aria-current={item === page ? "page" : undefined}
              onClick={() => onPageChange(item)}
            >
              {item}
            </button>
          ),
        )}
        <button
          className={cx(pageButton, "text-ink hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-40")}
          type="button"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
