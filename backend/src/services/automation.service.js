const prisma = require("../prismaClient");
const auditService = require("./audit.service");

const MAINTENANCE_COMPLETED_ACTION = "automation.maintenance.completed";

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

// Applies an update to the given ids and writes one audit row per id in the same
// transaction, so data changes and their audit trail succeed or fail together.
async function applyWithAudit(ids, updateMany, action, metadata) {
  if (ids.length === 0) {
    return { count: 0 };
  }

  const [result] = await prisma.$transaction([
    updateMany(ids),
    prisma.auditLog.createMany({
      data: ids.map((id) => ({ action, actorId: null, targetId: id, metadata })),
    }),
  ]);
  return result;
}

async function promoteTrustedUsers() {
  const users = await prisma.user.findMany({
    where: {
      createdAt: { lt: daysAgo(30) },
      deletedAt: null,
      uploadPrivilege: "restricted",
      files: { none: { reportsCount: { gt: 0 } } },
    },
    select: { id: true },
  });

  return applyWithAudit(
    users.map((user) => user.id),
    (ids) => prisma.user.updateMany({ where: { id: { in: ids } }, data: { uploadPrivilege: "trusted" } }),
    "automation.user.promoted_trusted",
    { uploadPrivilege: "trusted" },
  );
}

async function autoApprovePendingFiles() {
  const files = await prisma.file.findMany({
    where: { status: "pending", createdAt: { lt: daysAgo(30) }, reportsCount: 0 },
    select: { id: true },
  });

  return applyWithAudit(
    files.map((file) => file.id),
    (ids) =>
      prisma.file.updateMany({
        where: { id: { in: ids }, status: "pending", reportsCount: 0 },
        data: { status: "approved" },
      }),
    "automation.file.auto_approved",
  );
}

async function markStaleFiles() {
  const files = await prisma.file.findMany({
    where: { updatedAt: { lt: daysAgo(365) }, isStale: false },
    select: { id: true },
  });

  return applyWithAudit(
    files.map((file) => file.id),
    (ids) => prisma.file.updateMany({ where: { id: { in: ids }, isStale: false }, data: { isStale: true } }),
    "automation.file.marked_stale",
  );
}

async function runModerationMaintenance() {
  const jobs = { promotedUsers: promoteTrustedUsers, approvedFiles: autoApprovePendingFiles, staleFiles: markStaleFiles };
  const names = Object.keys(jobs);
  // allSettled: one failing job must not hide or block the others.
  const results = await Promise.allSettled(names.map((name) => jobs[name]()));

  const summary = {};
  const failures = [];
  results.forEach((result, index) => {
    const name = names[index];
    if (result.status === "fulfilled") {
      summary[name] = result.value.count;
    } else {
      summary[name] = null;
      failures.push(name);
      console.error(`Maintenance job "${name}" failed:`, result.reason);
    }
  });

  await auditService.logAction({
    action: MAINTENANCE_COMPLETED_ACTION,
    metadata: { ...summary, failures },
  });

  return { ...summary, failures };
}

async function getLastMaintenanceRun() {
  const entry = await prisma.auditLog.findFirst({
    where: { action: MAINTENANCE_COMPLETED_ACTION },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return entry?.createdAt ?? null;
}

module.exports = {
  autoApprovePendingFiles,
  getLastMaintenanceRun,
  markStaleFiles,
  promoteTrustedUsers,
  runModerationMaintenance,
};
