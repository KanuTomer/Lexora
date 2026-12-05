const communityService = require("../services/community.service");
const notificationService = require("../services/notification.service");

async function rateFile(req, res) {
  res.json({ data: await communityService.rateFile(req.params.id, req.user, req.body.value) });
}

async function removeRating(req, res) {
  res.json({ data: await communityService.removeRating(req.params.id, req.user) });
}

async function listComments(req, res) {
  res.json(await communityService.listComments(req.params.id, req.user, req.query));
}

async function addComment(req, res) {
  res.status(201).json({ data: await communityService.addComment(req.params.id, req.user, req.body) });
}

async function deleteComment(req, res) {
  await communityService.deleteComment(req.params.id, req.user);
  res.status(204).send();
}

async function listNotifications(req, res) {
  res.json(await notificationService.listNotifications(req.user.id, req.query));
}

async function markNotificationRead(req, res) {
  await notificationService.markRead(req.user.id, req.params.id);
  res.status(204).send();
}

async function markAllNotificationsRead(req, res) {
  res.json({ data: await notificationService.markAllRead(req.user.id) });
}

module.exports = {
  addComment,
  deleteComment,
  listComments,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  rateFile,
  removeRating,
};
