const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../prismaClient");
const { jwtSecret } = require("../config/env");
const { uploadBuffer } = require("./cloudinary.service");
const { validateUsername } = require("../utils/username");
const { createHttpError } = require("../utils/http");
const { sendVerificationEmail } = require("./account.service");

function debugLog(...args) {
  if (process.env.NODE_ENV !== "production") {
    console.log(...args);
  }
}

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role }, jwtSecret, { expiresIn: "7d" });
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

  if (file && file.buffer) {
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

module.exports = { login, signup };
