const prisma = require("../prismaClient");
const { createHttpError } = require("../utils/http");
const { buildPaginationMeta, parsePagination } = require("../utils/pagination");

// Notifications are a side effect: a failure is logged and never fails the action
// that caused it.
async function notify(userId, { type, title, body = null, link = null }) {
  if (!userId) return;
  try {
    await prisma.notification.create({ data: { userId, type, title, body, link } });
  } catch (error) {
    console.error(`Could not create "${type}" notification`, error.message);
  }
}

async function listNotifications(userId, query = {}) {
  const { page, limit, skip, take } = parsePagination(query);
  const where = { userId, ...(query.unread === "true" ? { readAt: null } : {}) };
  const [data, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip, take }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { data, meta: { ...buildPaginationMeta(total, page, limit), unreadCount } };
}

async function markRead(userId, id) {
  const { count } = await prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
  if (count === 0 && !(await prisma.notification.findFirst({ where: { id, userId }, select: { id: true } }))) {
    throw createHttpError("Notification not found", 404);
  }
}

async function markAllRead(userId) {
  const { count } = await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  return { count };
}

module.exports = { listNotifications, markAllRead, markRead, notify };
