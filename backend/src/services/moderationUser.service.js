const userRepository = require("../repositories/user.repository");
const auditService = require("./audit.service");
const { createHttpError } = require("../utils/http");

const allowedPrivileges = new Set(["restricted", "trusted"]);

function canModerateTarget(actor, target) {
  if (actor.role === "admin") {
    return true;
  }

  if (target.role !== "user") {
    return false;
  }

  return Boolean(
    actor.collegeId &&
      actor.programId &&
      target.collegeId === actor.collegeId &&
      target.programId === actor.programId,
  );
}

async function listUsers(actor) {
  if (actor.role === "admin") {
    return userRepository.adminFindMany({});
  }

  if (!actor.collegeId || !actor.programId) {
    return [];
  }

  return userRepository.findScopedUsers({
    collegeId: actor.collegeId,
    programId: actor.programId,
  });
}

async function updatePrivilege(actor, targetUserId, uploadPrivilege) {
  if (!allowedPrivileges.has(uploadPrivilege)) {
    throw createHttpError("Invalid upload privilege", 400);
  }

  const target = await userRepository.findById(targetUserId);
  if (!target) {
    throw createHttpError("User not found", 404);
  }

  if (target.role !== "user" && uploadPrivilege !== "trusted") {
    throw createHttpError("Moderator and admin accounts must remain trusted", 400);
  }

  if (!canModerateTarget(actor, target)) {
    throw createHttpError("Forbidden", 403);
  }

  const user = await userRepository.update(targetUserId, { uploadPrivilege });
  await auditService.logAction({
    action: "moderation.upload_privilege.changed",
    actorId: actor.id,
    targetId: targetUserId,
    metadata: { uploadPrivilege },
  });
  return user;
}

module.exports = { listUsers, updatePrivilege };
