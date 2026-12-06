const prisma = require("../prismaClient");
const auditService = require("./audit.service");
const { notify } = require("./notification.service");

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

// Restricted uploaders become trusted once moderators have approved enough of their
// uploads, none of their files is currently reported, and nothing of theirs was
// rejected recently. Account age alone no longer counts.
const TRUSTED_AFTER_APPROVED_UPLOADS = 3;
const REJECTION_COOLDOWN_DAYS = 30;
// Pending uploads waiting this long are flagged to the course's moderators once.
const ESCALATE_PENDING_AFTER_DAYS = 7;
const DOWNLOAD_DAYS_KEPT = 7;

async function promoteTrustedUsers() {
  const approvedCounts = await prisma.file.groupBy({
    by: ["uploadedById"],
    where: { status: "approved", uploadedBy: { uploadPrivilege: "restricted", deletedAt: null, role: "user" } },
    _count: { _all: true },
    having: { uploadedById: { _count: { gte: TRUSTED_AFTER_APPROVED_UPLOADS } } },
  });
  if (approvedCounts.length === 0) {
    return { count: 0 };
  }

  const users = await prisma.user.findMany({
    where: {
      id: { in: approvedCounts.map((row) => row.uploadedById) },
      files: {
        none: {
          OR: [{ reportsCount: { gt: 0 } }, { status: "rejected", moderatedAt: { gte: daysAgo(REJECTION_COOLDOWN_DAYS) } }],
        },
      },
    },
    select: { id: true },
  });

  return applyWithAudit(
    users.map((user) => user.id),
    (ids) =>
      prisma.user.updateMany({ where: { id: { in: ids }, uploadPrivilege: "restricted" }, data: { uploadPrivilege: "trusted" } }),
    "automation.user.promoted_trusted",
    { uploadPrivilege: "trusted", approvedUploadsRequired: TRUSTED_AFTER_APPROVED_UPLOADS },
  );
}

// Moderators of the file's course, or every admin when the course has none.
async function findReviewers(courseId, collegeId) {
  const moderators = await prisma.user.findMany({
    where: { role: "moderator", deletedAt: null, collegeId, program: { courseId } },
    select: { id: true, role: true },
  });
  if (moderators.length > 0) {
    return moderators;
  }
  return prisma.user.findMany({ where: { role: "admin", deletedAt: null }, select: { id: true, role: true } });
}

// Pending uploads are never approved automatically. Once one has waited a week it is
// marked as escalated (once) and the course's reviewers get one reminder per course.
async function escalatePendingFiles() {
  const files = await prisma.file.findMany({
    where: { status: "pending", escalatedAt: null, createdAt: { lt: daysAgo(ESCALATE_PENDING_AFTER_DAYS) } },
    select: { id: true, subject: { select: { courseId: true, course: { select: { collegeId: true } } } } },
  });

  const result = await applyWithAudit(
    files.map((file) => file.id),
    (ids) =>
      prisma.file.updateMany({
        where: { id: { in: ids }, status: "pending", escalatedAt: null },
        data: { escalatedAt: new Date() },
      }),
    "automation.file.escalated",
    { waitedDays: ESCALATE_PENDING_AFTER_DAYS },
  );

  const byCourse = new Map();
  for (const file of files) {
    const key = file.subject.courseId;
    const entry = byCourse.get(key) ?? { collegeId: file.subject.course.collegeId, count: 0 };
    entry.count += 1;
    byCourse.set(key, entry);
  }
  const notified = new Set();
  for (const [courseId, { collegeId, count }] of byCourse) {
    for (const reviewer of await findReviewers(courseId, collegeId)) {
      // An admin covering several courses gets a single reminder.
      if (reviewer.role === "admin" && notified.has(reviewer.id)) continue;
      notified.add(reviewer.id);
      await notify(reviewer.id, {
        type: "moderation.escalated",
        title: reviewer.role === "admin" ? "Uploads are waiting for review" : `${count} ${count === 1 ? "upload has" : "uploads have"} waited over a week for review`,
        body: "Pending uploads are no longer approved automatically. Approve or reject them in the Pending queue.",
        link: reviewer.role === "admin" ? "/admin/moderation" : "/moderation",
      });
    }
  }

  return result;
}

// Download days only matter for today's de-duplication; keep a week for safety.
async function pruneDownloadDays() {
  return prisma.fileDownload.deleteMany({ where: { day: { lt: daysAgo(DOWNLOAD_DAYS_KEPT) } } });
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
  const jobs = {
    promotedUsers: promoteTrustedUsers,
    escalatedFiles: escalatePendingFiles,
    staleFiles: markStaleFiles,
    prunedDownloadDays: pruneDownloadDays,
  };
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
  escalatePendingFiles,
  getLastMaintenanceRun,
  markStaleFiles,
  promoteTrustedUsers,
  pruneDownloadDays,
  TRUSTED_AFTER_APPROVED_UPLOADS,
  runModerationMaintenance,
};
