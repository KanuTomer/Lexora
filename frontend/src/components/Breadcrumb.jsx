import { ChevronRight, Home } from "lucide-react";
import { Link } from "react-router-dom";

// home: where the first crumb points; admins pages pass their overview instead.
export default function Breadcrumb({ items = [], home = { to: "/dashboard", label: "Dashboard" } }) {
  return (
    <nav className="mb-3 flex flex-wrap items-center gap-1 text-sm text-muted" aria-label="Breadcrumb">
      <Link className="inline-flex items-center gap-1 hover:text-brand-700" to={home.to}>
        <Home className="h-4 w-4" aria-hidden="true" />
        {home.label}
      </Link>
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
          {item.to ? (
            <Link className="hover:text-brand-700" to={item.to}>
              {item.label}
            </Link>
          ) : (
            <span className="truncate text-ink" aria-current="page">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
