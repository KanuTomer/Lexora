const crypto = require("crypto");

// Guards endpoints meant for the external scheduler. Without MAINTENANCE_TOKEN set the
// endpoints are disabled and answer 404, as if they did not exist.
function requireMaintenanceToken(req, res, next) {
  const expected = process.env.MAINTENANCE_TOKEN;
  if (!expected) {
    return res.status(404).json({ message: "Not found" });
  }

  const provided = req.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ message: "Invalid maintenance token" });
  }

  return next();
}

module.exports = { requireMaintenanceToken };
