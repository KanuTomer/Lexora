import { compactSelectClass } from "./ui/Field.jsx";

// withRelevance adds the "Best match" order that only search results support.
export default function FileSort({ value, onChange, withRelevance = false }) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
      Sort
      <select className={compactSelectClass} value={value} onChange={(event) => onChange(event.target.value)}>
        {withRelevance ? <option value="relevance">Best match</option> : null}
        <option value="recent">Recent</option>
        <option value="downloads">Most downloaded</option>
        <option value="rating">Highest rated</option>
      </select>
    </label>
  );
}
