// The session JWT travels in an httpOnly cookie, so page scripts cannot read it. The
// frontend reaches the API through Vercel's /api rewrite, which makes the cookie
// first-party; SameSite=Lax keeps other sites from sending it with their requests.
const SESSION_COOKIE = "lexora_session";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MAX_AGE_MS });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function readSessionToken(req) {
  const authHeader = req.header("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return { token: authHeader.slice(7), source: "header" };
  }
  const cookieToken = readCookie(req, SESSION_COOKIE);
  return cookieToken ? { token: cookieToken, source: "cookie" } : { token: null, source: null };
}

module.exports = { SESSION_COOKIE, clearSessionCookie, readSessionToken, setSessionCookie };
