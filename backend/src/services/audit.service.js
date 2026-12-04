const prisma = require("../prismaClient");

// Automation and other system actions are logged with a null actor.
async function logAction({ action, actorId, targetId, metadata }) {
  return prisma.auditLog.create({
    data: {
      action,
      actorId: actorId || null,
      targetId: targetId || null,
      metadata: metadata || undefined,
    },
  });
}

module.exports = { logAction };
