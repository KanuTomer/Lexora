import { Star } from "lucide-react";
import { useState } from "react";
import { cx } from "../ui/cx.js";

// Read-only when onRate is missing. Hovering previews the rating before the click.
export default function RatingStars({ value = 0, onRate, disabled = false, size = "md", label = "Rating" }) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;
  const iconClass = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";

  if (!onRate) {
    return (
      <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${label}: ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cx(iconClass, star <= Math.round(value) ? "fill-amber-400 text-amber-600" : "text-line")}
            aria-hidden="true"
          />
        ))}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-0.5" role="radiogroup" aria-label={label} onMouseLeave={() => setHovered(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} star${star > 1 ? "s" : ""}`}
          className="rounded p-0.5 disabled:cursor-not-allowed"
          disabled={disabled}
          onMouseEnter={() => setHovered(star)}
          onFocus={() => setHovered(star)}
          onBlur={() => setHovered(0)}
          onClick={() => onRate(star === value ? 0 : star)}
        >
          <Star className={cx(iconClass, star <= shown ? "fill-amber-400 text-amber-600" : "text-muted/50")} aria-hidden="true" />
        </button>
      ))}
    </span>
  );
}
