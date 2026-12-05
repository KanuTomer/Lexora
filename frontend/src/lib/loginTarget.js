// Where to go after logging in. "from" comes from ProtectedRoute state or the
// expired-session redirect; only same-site paths are accepted so the parameter cannot
// redirect off-site.
export function loginTarget(user, location, searchParams) {
  if (user?.role === "admin") return "/admin";
  const fromQuery = searchParams.get("from");
  const safeFromQuery = fromQuery?.startsWith("/") && !fromQuery.startsWith("//") ? fromQuery : null;
  return location.state?.from?.pathname || safeFromQuery || "/dashboard";
}
