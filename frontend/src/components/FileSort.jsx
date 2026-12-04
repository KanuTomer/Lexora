import { compactSelectClass } from "./ui/Field.jsx";

export default function FileSort({ value, onChange }) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
      Sort
      <select className={compactSelectClass} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="recent">Recent</option>
        <option value="downloads">Most downloaded</option>
      </select>
    </label>
  );
}
