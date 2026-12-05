const { isEmailEnabled } = require("../services/email.service");
const { setSessionCookie } = require("../utils/session");
const userService = require("../services/user.service");

async function listUsers(req, res) {
  const users = await userService.listUsers();
  res.json({ data: users });
}

async function getUser(req, res) {
  const user = await userService.getUser(req.params.userId);
  res.json({ data: user });
}

async function getMe(req, res) {
  const user = await userService.getCurrentUser(req.user.id);
  // Sessions from before 0.5.0 kept the token in localStorage and send it as a Bearer
  // header; hand them the cookie so the frontend can drop the stored token.
  if (req.authSource === "header" && req.get("X-Session-Upgrade") === "1") {
    setSessionCookie(res, req.get("Authorization").slice(7));
  }
  res.json({ data: { ...user, emailVerificationRequired: isEmailEnabled() } });
}

async function updateMe(req, res) {
  const user = await userService.updateCurrentUser(req.user.id, req.body);
  res.json({ data: user });
}

async function updateDetails(req, res) {
  const user = await userService.updateCurrentUserDetails(req.user.id, req.body);
  res.json({ data: user });
}

async function updateAvatar(req, res) {
  if (!req.file) {
    return res.status(400).json({ message: "Avatar image is required" });
  }

  const user = await userService.updateAvatar(req.user.id, req.file);
  res.json({ data: user });
}

module.exports = { listUsers, getUser, getMe, updateMe, updateDetails, updateAvatar };
