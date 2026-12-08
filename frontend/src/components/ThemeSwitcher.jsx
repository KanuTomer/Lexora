import { Monitor, Moon, Sun } from "lucide-react";
import { setThemePreference, useThemePreference } from "../lib/theme.js";
import { cx } from "./ui/cx.js";

const options = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

// Three-way theme control: follow the system, or force light or dark. compact shows
// icons only (the labels stay for screen readers), for narrow headers.
export default function ThemeSwitcher({ className, compact = false }) {
  const preference = useThemePreference();

  return (
    <div className={cx("inline-flex rounded-lg bg-surface p-0.5 ring-1 ring-inset ring-line", className)} role="group" aria-label="Theme">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          className={cx(
            "inline-flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors",
            preference === value ? "bg-canvas text-ink shadow-sm" : "text-muted hover:text-ink",
          )}
          type="button"
          aria-pressed={preference === value}
          title={`${label} theme`}
          onClick={() => setThemePreference(value)}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className={compact ? "sr-only" : undefined}>{label}</span>
        </button>
      ))}
    </div>
  );
}
