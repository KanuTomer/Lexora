import { Link } from "react-router-dom";
import { cx } from "./cx.js";

const variants = {
  primary: "bg-primary text-white shadow-sm hover:bg-primary-hover disabled:bg-primary",
  secondary: "border border-line bg-canvas text-ink shadow-sm hover:bg-surface",
  ghost: "text-muted hover:bg-surface hover:text-ink",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 disabled:bg-red-600 dark:hover:bg-red-500",
};

const sizes = {
  sm: "h-8 gap-1.5 px-3 text-sm",
  md: "h-10 gap-2 px-4 text-sm",
};

export function buttonClass({ variant = "primary", size = "md", className } = {}) {
  return cx(
    "inline-flex shrink-0 items-center justify-center rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    sizes[size],
    className,
  );
}

// Renders a router Link when `to` is given, otherwise a button (type="button" by default).
export default function Button({ variant, size, className, to, type = "button", children, ...props }) {
  const classes = buttonClass({ variant, size, className });
  if (to) {
    return (
      <Link className={classes} to={to} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button className={classes} type={type} {...props}>
      {children}
    </button>
  );
}

export function IconButton({ label, className, tone = "default", children, ...props }) {
  return (
    <button
      className={cx(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        tone === "danger" ? "hover:bg-red-50 hover:text-red-600 dark:hover:text-red-400" : "hover:bg-brand-50 hover:text-brand-700",
        className,
      )}
      type="button"
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </button>
  );
}
