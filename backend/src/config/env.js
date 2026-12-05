const dotenv = require("dotenv");

dotenv.config({ quiet: true });

// Fail fast: without these the server would boot but every request would fail.
const missingRequired = ["DATABASE_URL", "JWT_SECRET"].filter((name) => !process.env[name]);
if (missingRequired.length > 0) {
  throw new Error(`Missing required environment variables: ${missingRequired.join(", ")}`);
}

const missingCloudinary = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].filter(
  (name) => !process.env[name],
);
if (missingCloudinary.length > 0) {
  console.warn(`Cloudinary is not configured (missing ${missingCloudinary.join(", ")}); uploads will fail.`);
}

const configuredClientOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
  : [];

const defaultDevOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
const clientOrigins = Array.from(new Set([...configuredClientOrigins, ...defaultDevOrigins]));

// Base URL of the frontend, used for links in emails.
const appUrl = (process.env.APP_URL || configuredClientOrigins[0] || "http://localhost:5173").replace(/\/$/, "");

module.exports = {
  appUrl,
  port: process.env.PORT || 4000,
  baseUrl: process.env.BASE_URL,
  clientOrigin: process.env.CLIENT_ORIGIN,
  clientOrigins,
  // OAuth Web client ID for Google sign-in. Not secret; leave unset to turn Google sign-in off.
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null,
  jwtSecret: process.env.JWT_SECRET,
  nodeEnv: process.env.NODE_ENV || "development",
};
