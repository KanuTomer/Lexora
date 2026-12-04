const auditRepository = require("../repositories/auditRepository");

// Automation and other system actions are logged with a null actor.
async function logAction({ action, actorId, targetId, metadata }) {
  return auditRepository.create({
    action,
    actorId: actorId || null,
    targetId: targetId || null,
    metadata: metadata || undefined,
  });
}

module.exports = { logAction };
