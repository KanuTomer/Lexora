const jwt = require("jsonwebtoken");
const userRepository = require("../repositories/user.repository");
const prisma = require("../prismaClient");
const { jwtSecret } = require("../config/env");
const { readSessionToken } = require("../utils/session");

const ACTIVITY_INTERVAL_MS = 60 * 60 * 1000;

// Records activity at most once an hour per user, for the admin analytics.
function touchLastActive(user) {
  if (user.lastActiveAt && Date.now() - user.lastActiveAt.getTime() < ACTIVITY_INTERVAL_MS) {
    return;
  }
  prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } }).catch((error) => {
    console.error("Could not record user activity", error.message);
  });
}

// Accepts the session cookie (browsers) or a Bearer token (API clients, smoke tests).
async function requireAuth(req, res, next) {
  const { token, source } = readSessionToken(req);

  if (!token) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    const found = await userRepository.findById(payload.userId, { includeEmail: true, includeSessionVersion: true });
    // Tokens from before 0.8.0 carry no version and count as version 0.
    if (!found || found.deletedAt || (payload.sv ?? 0) !== found.sessionVersion) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    const { sessionVersion, ...user } = found;

    req.user = user;
    req.authSource = source;
    req.sessionVersion = sessionVersion;
    touchLastActive(user);
    return next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    const allowedRoles = Array.isArray(role) ? role : [role];
    if (!allowedRoles.includes(req.user?.role)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    return next();
  };
}

module.exports = { requireAuth, requireRole };
