const accountService = require("../services/account.service");
const authService = require("../services/auth.service");
const { clearSessionCookie, setSessionCookie } = require("../utils/session");

function debugLog(...args) {
  if (process.env.NODE_ENV !== "production") {
    console.log(...args);
  }
}

async function signup(req, res) {
  debugLog("[signup] controller received request", {
    hasBody: Boolean(req.body),
    bodyFields: req.body ? Object.keys(req.body) : [],
    hasFile: Boolean(req.file),
  });
  const session = await authService.signup(req.body, req.file);
  setSessionCookie(res, session.token);
  res.status(201).json({ data: session });
}

async function login(req, res) {
  const session = await authService.login(req.body);
  setSessionCookie(res, session.token);
  res.json({ data: session });
}

async function googleSignIn(req, res) {
  const session = await authService.googleSignIn(req.body.credential);
  setSessionCookie(res, session.token);
  res.status(session.isNewUser ? 201 : 200).json({ data: session });
}

async function signOutOtherSessions(req, res) {
  const session = await authService.signOutOtherSessions(req.user.id);
  setSessionCookie(res, session.token);
  res.json({ data: session });
}

function logout(req, res) {
  clearSessionCookie(res);
  res.status(204).send();
}

async function verifyEmail(req, res) {
  await accountService.verifyEmail(req.body.token);
  res.json({ data: { verified: true } });
}

async function resendVerification(req, res) {
  await accountService.resendVerification(req.user.id);
  res.status(202).json({ data: { sent: true } });
}

async function forgotPassword(req, res) {
  await accountService.requestPasswordReset(req.body.email);
  res.status(202).json({ data: { message: "If that email has an account, a reset link is on its way." } });
}

async function resetPassword(req, res) {
  await accountService.resetPassword(req.body.token, req.body.password);
  clearSessionCookie(res);
  res.json({ data: { reset: true } });
}

module.exports = {
  forgotPassword,
  googleSignIn,
  login,
  logout,
  resendVerification,
  resetPassword,
  signOutOtherSessions,
  signup,
  verifyEmail,
};
