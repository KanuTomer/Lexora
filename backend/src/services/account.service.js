const bcrypt = require("bcrypt");
const crypto = require("crypto");
const prisma = require("../prismaClient");
const { createHttpError } = require("../utils/http");
const { actionEmail, isEmailEnabled, sendEmail } = require("./email.service");

const TOKEN_TTL_MS = {
  email_verification: 24 * 60 * 60 * 1000,
  password_reset: 60 * 60 * 1000,
};
const MIN_PASSWORD_LENGTH = 8;

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Issues a fresh one-time token and retires any unused one of the same type.
async function issueToken(userId, type) {
  const token = crypto.randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.userToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }),
    prisma.userToken.create({
      data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + TOKEN_TTL_MS[type]) },
    }),
  ]);
  return token;
}

async function findUsableToken(token, type) {
  if (typeof token !== "string" || token.length < 20) {
    throw createHttpError("This link is invalid or has expired", 400);
  }
  const record = await prisma.userToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!record || record.type !== type || record.usedAt || record.expiresAt < new Date() || record.user.deletedAt) {
    throw createHttpError("This link is invalid or has expired", 400);
  }
  return record;
}

async function sendVerificationEmail(user) {
  if (!isEmailEnabled() || user.emailVerifiedAt) {
    return { sent: false };
  }
  const token = await issueToken(user.id, "email_verification");
  const message = actionEmail({
    greeting: `Hi ${user.name || user.username},`,
    intro: "Confirm your email address to start uploading to Lexora.",
    action: "Verify email",
    path: `/verify-email?token=${token}`,
    outro: "The link works for 24 hours. If you didn't create an account, you can ignore this email.",
  });
  return sendEmail({ to: user.email, subject: "Verify your Lexora email", ...message });
}

async function resendVerification(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (user.emailVerifiedAt) {
    throw createHttpError("Your email is already verified", 400);
  }
  if (!isEmailEnabled()) {
    throw createHttpError("Email sending is not configured", 503);
  }
  await sendVerificationEmail(user);
}

async function verifyEmail(token) {
  const record = await findUsableToken(token, "email_verification");
  const now = new Date();
  await prisma.$transaction([
    prisma.userToken.update({ where: { id: record.id }, data: { usedAt: now } }),
    prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: record.user.emailVerifiedAt ?? now } }),
  ]);
}

// Always succeeds from the caller's point of view, so the endpoint can't be used to
// find out which addresses have accounts.
async function requestPasswordReset(email) {
  const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalized) {
    throw createHttpError("Email is required", 400);
  }
  if (!isEmailEnabled()) {
    throw createHttpError("Password reset by email isn't available yet. Ask an admin to set a new password for you.", 503);
  }

  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (!user || user.deletedAt) {
    return;
  }

  const token = await issueToken(user.id, "password_reset");
  const message = actionEmail({
    greeting: `Hi ${user.name || user.username},`,
    intro: "Someone asked to reset the password for your Lexora account.",
    action: "Choose a new password",
    path: `/reset-password?token=${token}`,
    outro: "The link works for one hour. If you didn't ask for this, ignore this email; your password stays the same.",
  });
  await sendEmail({ to: user.email, subject: "Reset your Lexora password", ...message });
}

async function resetPassword(token, password) {
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    throw createHttpError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }
  const record = await findUsableToken(token, "password_reset");
  const now = new Date();
  // Following the emailed link proves the address, so it also counts as verification.
  await prisma.$transaction([
    prisma.userToken.updateMany({ where: { userId: record.userId, type: "password_reset", usedAt: null }, data: { usedAt: now } }),
    prisma.user.update({
      where: { id: record.userId },
      data: {
        password: await bcrypt.hash(password, 12),
        emailVerifiedAt: record.user.emailVerifiedAt ?? now,
        // Signs the account out everywhere, in case someone else had it.
        sessionVersion: { increment: 1 },
      },
    }),
  ]);
}

module.exports = {
  hashToken,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  sendVerificationEmail,
  verifyEmail,
};
