const fileService = require("../services/file.service");
const moderationUserService = require("../services/moderationUser.service");

async function listFiles(req, res) {
  const result = await fileService.listFiles({ ...req.query, status: "pending" }, req.user);
  res.json(result);
}

async function listReportedFiles(req, res) {
  const result = await fileService.listReportedFiles(req.query, req.user);
  res.json(result);
}

async function listStaleFiles(req, res) {
  const result = await fileService.listStaleFiles(req.query, req.user);
  res.json(result);
}

async function listUsers(req, res) {
  const users = await moderationUserService.listUsers(req.user);
  res.json({ data: users });
}

async function updateUserPrivilege(req, res) {
  const user = await moderationUserService.updatePrivilege(
    req.user,
    req.params.id,
    req.body.uploadPrivilege,
  );
  res.json({ data: user });
}

async function approveFile(req, res) {
  const file = await fileService.approveFileAsModerator(
    req.params.id ?? req.params.fileId,
    req.user,
  );
  res.json({ data: file });
}

async function deleteFile(req, res) {
  await fileService.deleteFileAsModerator(req.params.id ?? req.params.fileId, req.user);
  res.status(204).send();
}

async function rejectFile(req, res) {
  const file = await fileService.rejectFileAsModerator(
    req.params.id ?? req.params.fileId,
    req.user,
    req.body?.reason,
  );
  res.json({ data: file });
}

async function ignoreFile(req, res) {
  const file = await fileService.ignoreReportsAsModerator(
    req.params.id ?? req.params.fileId,
    req.user,
  );
  res.json({ data: file });
}

async function keepFile(req, res) {
  const file = await fileService.keepStaleFileAsModerator(
    req.params.id ?? req.params.fileId,
    req.user,
  );
  res.json({ data: file });
}

module.exports = {
  approveFile,
  deleteFile,
  rejectFile,
  ignoreFile,
  listFiles,
  listReportedFiles,
  listStaleFiles,
  listUsers,
  updateUserPrivilege,
  keepFile,
};
