const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../prismaClient");
const { jwtSecret } = require("../config/env");
const { uploadBuffer } = require("./cloudinary.service");
const { validateUsername } = require("../utils/username");
const { createHttpError } = require("../utils/http");
const { isAcceptedAvatar } = require("../utils/fileFormats");
const { sendVerificationEmail } = require("./account.service");
const { isGoogleSignInEnabled, verifyGoogleIdToken } = require("../utils/googleToken");

function debugLog(...args) {
  if (process.env.NODE_ENV !== "production") {
    console.log(...args);
  }
}

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role, sv: user.sessionVersion ?? 0 }, jwtSecret, { expiresIn: "7d" });
}

function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    role: user.role,
    uploadPrivilege: user.uploadPrivilege,
    avatarUrl: user.avatarUrl,
    emailVerifiedAt: user.emailVerifiedAt ?? null,
  };
}

async function signup(payload = {}, file = null) {
  debugLog("[signup] service start", {
    hasPayload: Boolean(payload),
    payloadFields: payload ? Object.keys(payload) : [],
    hasAvatarFile: Boolean(file),
    hasAvatarBuffer: Boolean(file?.buffer),
  });

  const usernameValidation = validateUsername(payload.username);
  const username = usernameValidation.username;
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  const normalizedPayload = { username, email, password };

  debugLog("[signup] before validation", {
    hasUsername: Boolean(username),
    hasEmail: Boolean(email),
    hasPassword: Boolean(password),
  });

  const missingFields = ["username", "email", "password"].filter((field) => !normalizedPayload[field]);

  if (missingFields.length > 0) {
    throw createHttpError("Missing required signup fields", 400, { missingFields });
  }

  if (usernameValidation.message) {
    throw createHttpError(usernameValidation.message, 400);
  }

  debugLog("[signup] validation passed");

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw createHttpError("Email is already registered", 400);
  }

  debugLog("[signup] email availability check passed");

  const existingUsername = await prisma.user.findUnique({ where: { username } });
  if (existingUsername) {
    throw createHttpError("Username already taken", 400);
  }

  debugLog("[signup] username availability check passed");

  const hashedPassword = await bcrypt.hash(password, 12);
  debugLog("[signup] password hashed");

  let avatarUrl = null;
  let avatarPublicId = null;

  // Signup never fails over the avatar: one that isn't really a PNG, JPEG or WebP is dropped.
  if (file && file.buffer && isAcceptedAvatar(file)) {
    debugLog("[signup] before Cloudinary avatar upload", {
      mimetype: file.mimetype,
      size: file.size,
    });

    try {
      const result = await uploadBuffer(file.buffer, "lexora/avatars");
      avatarUrl = result.secure_url;
      avatarPublicId = result.public_id;
      debugLog("[signup] Cloudinary avatar upload succeeded", {
        publicId: avatarPublicId,
      });
    } catch (err) {
      console.error("[signup] Cloudinary avatar upload failed; continuing without avatar", {
        message: err.message,
        stack: err.stack,
      });
    }
  } else {
    debugLog("[signup] no avatar file supplied; skipping Cloudinary upload");
  }

  debugLog("[signup] before prisma.user.create");
  let user;
  try {
    user = await prisma.user.create({
      data: { username, email, password: hashedPassword, avatarUrl, avatarPublicId },
      select: { id: true, username: true, name: true, email: true, role: true, uploadPrivilege: true, avatarUrl: true, emailVerifiedAt: true, createdAt: true },
    });
  } catch (error) {
    if (error.code === "P2002") {
      throw createHttpError("Username already exists", 400);
    }
    throw error;
  }
  debugLog("[signup] prisma.user.create succeeded", { userId: user.id });

  // A failed email must not fail the signup; the user can ask for another link.
  await sendVerificationEmail(user).catch((error) => {
    console.error("[signup] verification email failed", error.message);
  });

  return {
    token: signToken(user),
    user: sanitizeUser(user),
  };
}

async function login(payload = {}) {
  const usernameValidation = validateUsername(payload.username);
  const username = usernameValidation.username;
  const password = typeof payload.password === "string" ? payload.password : "";
  const normalizedPayload = { username, password };
  const missingFields = ["username", "password"].filter((field) => !normalizedPayload[field]);

  if (missingFields.length > 0) {
    throw createHttpError("Missing required login fields", 400, { missingFields });
  }

  if (usernameValidation.message) {
    throw createHttpError("Invalid credentials", 401);
  }

  const user = await prisma.user.findUnique({ where: { username } });
  if (user && !user.password && user.googleId && !user.deletedAt) {
    throw createHttpError("This account signs in with Google. Use the Google button instead.", 401);
  }
  if (!user || !user.password || user.deletedAt) {
    throw createHttpError("Invalid credentials", 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    throw createHttpError("Invalid credentials", 401);
  }

  return {
    token: signToken(user),
    user: sanitizeUser(user),
  };
}

// A username for a new Google account, built from the email's local part. Usernames
// are public, so a random suffix is added only when the plain one is taken.
async function availableUsername(email) {
  let base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 24);
  if (base.length < 3) {
    base = `user${base}`;
  }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}${crypto.randomInt(1000, 10000)}`;
    const taken = await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } });
    if (!taken) {
      return candidate;
    }
  }
  return `user${crypto.randomBytes(6).toString("hex")}`;
}

// Sign in (or sign up) with a Google ID token from Google Identity Services. A Google
// account is matched by its subject ID first, then linked to an existing account with
// the same verified email; otherwise a new, already verified account is created and
// the client sends the user on to pick their college.
async function googleSignIn(credential) {
  if (!isGoogleSignInEnabled()) {
    throw createHttpError("Google sign-in isn't available", 503);
  }
  if (typeof credential !== "string" || !credential) {
    throw createHttpError("Google credential is required", 400);
  }

  let profile;
  try {
    profile = await verifyGoogleIdToken(credential);
  } catch (error) {
    debugLog("[google] token verification failed", error.message);
    throw createHttpError("Google sign-in failed. Please try again.", 401);
  }

  const email = typeof profile?.email === "string" ? profile.email.trim().toLowerCase() : "";
  const emailVerified = profile?.email_verified === true || profile?.email_verified === "true";
  if (!profile?.sub || !email) {
    throw createHttpError("Google sign-in failed. Please try again.", 401);
  }
  if (!emailVerified) {
    throw createHttpError("Your Google account's email address isn't verified", 401);
  }

  let user = await prisma.user.findUnique({ where: { googleId: profile.sub } });
  let isNewUser = false;

  if (!user) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (existing.deletedAt) {
        throw createHttpError("Invalid credentials", 401);
      }
      if (existing.googleId) {
        throw createHttpError("This email is linked to a different Google account", 409);
      }
      user = await prisma.user.update({
        where: { id: existing.id },
        data: { googleId: profile.sub, emailVerifiedAt: existing.emailVerifiedAt ?? new Date() },
      });
    } else {
      try {
        user = await prisma.user.create({
          data: {
            username: await availableUsername(email),
            email,
            name: typeof profile.name === "string" ? profile.name.trim().slice(0, 100) || null : null,
            googleId: profile.sub,
            password: null,
            emailVerifiedAt: new Date(),
            avatarUrl: typeof profile.picture === "string" ? profile.picture : null,
          },
        });
      } catch (error) {
        if (error.code === "P2002") {
          throw createHttpError("Google sign-in failed. Please try again.", 409);
        }
        throw error;
      }
      isNewUser = true;
    }
  }

  if (user.deletedAt) {
    throw createHttpError("Invalid credentials", 401);
  }

  return {
    token: signToken(user),
    user: sanitizeUser(user),
    isNewUser,
  };
}

// Ends every other session of this user: the version in all their existing tokens
// stops matching. The caller gets a fresh token so this session carries on.
async function signOutOtherSessions(userId) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
    select: { id: true, role: true, sessionVersion: true },
  });
  return { token: signToken(user) };
}

module.exports = { googleSignIn, login, signOutOtherSessions, signup };

