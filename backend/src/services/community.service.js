const prisma = require("../prismaClient");
const { createHttpError } = require("../utils/http");
const { buildPaginationMeta, parsePagination } = require("../utils/pagination");
const { getPublicFile } = require("./file.service");
const { notify } = require("./notification.service");

const MAX_COMMENT_LENGTH = 1000;
const authorSelect = { id: true, username: true, name: true, avatarUrl: true, role: true };

function canModerate(user) {
  return user?.role === "moderator" || user?.role === "admin";
}

// Recomputes the running totals inside the same transaction as the rating change.
async function syncRatingTotals(tx, fileId) {
  const { _count, _sum } = await tx.rating.aggregate({ where: { fileId }, _count: true, _sum: { value: true } });
  return tx.file.update({
    where: { id: fileId },
    data: { ratingCount: _count, ratingTotal: _sum.value ?? 0, ratingAverage: _count > 0 ? (_sum.value ?? 0) / _count : 0 },
    select: { id: true, ratingCount: true, ratingTotal: true },
  });
}

async function rateFile(fileId, user, value) {
  const rating = Number(value);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw createHttpError("Rating must be a whole number from 1 to 5", 400);
  }
  const file = await getPublicFile(fileId, user);
  if (file.uploadedById === user.id) {
    throw createHttpError("You can't rate your own upload", 400);
  }

  const totals = await prisma.$transaction(async (tx) => {
    await tx.rating.upsert({
      where: { fileId_userId: { fileId, userId: user.id } },
      create: { fileId, userId: user.id, value: rating },
      update: { value: rating },
    });
    return syncRatingTotals(tx, fileId);
  });
  return { ...totals, myRating: rating };
}

async function removeRating(fileId, user) {
  await getPublicFile(fileId, user);
  const totals = await prisma.$transaction(async (tx) => {
    await tx.rating.deleteMany({ where: { fileId, userId: user.id } });
    return syncRatingTotals(tx, fileId);
  });
  return { ...totals, myRating: null };
}

async function getMyRating(fileId, userId) {
  const rating = await prisma.rating.findUnique({ where: { fileId_userId: { fileId, userId } }, select: { value: true } });
  return rating?.value ?? null;
}

// Deleted comments keep their place (so replies still make sense) but lose their text.
function presentComment(comment) {
  return comment.deletedAt ? { ...comment, body: null, user: null } : comment;
}

async function listComments(fileId, user, query = {}) {
  await getPublicFile(fileId, user);
  const { page, limit, skip, take } = parsePagination(query);
  const where = { fileId, parentId: null };
  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      skip,
      take,
      include: {
        user: { select: authorSelect },
        replies: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { user: { select: authorSelect } } },
      },
    }),
    prisma.comment.count({ where }),
  ]);

  return {
    data: comments.map((comment) => ({ ...presentComment(comment), replies: comment.replies.map(presentComment) })),
    meta: buildPaginationMeta(total, page, limit),
  };
}

async function addComment(fileId, user, payload = {}) {
  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  if (!body) {
    throw createHttpError("Comment can't be empty", 400);
  }
  if (body.length > MAX_COMMENT_LENGTH) {
    throw createHttpError(`Comments are limited to ${MAX_COMMENT_LENGTH} characters`, 400);
  }
  const file = await getPublicFile(fileId, user);

  // Replies are one level deep: replying to a reply attaches to its thread.
  let parent = null;
  if (payload.parentId) {
    parent = await prisma.comment.findUnique({ where: { id: payload.parentId } });
    if (!parent || parent.fileId !== fileId) {
      throw createHttpError("The comment you're replying to doesn't exist", 404);
    }
    if (parent.parentId) {
      parent = await prisma.comment.findUnique({ where: { id: parent.parentId } });
    }
  }

  const [comment] = await prisma.$transaction([
    prisma.comment.create({
      data: { fileId, userId: user.id, parentId: parent?.id ?? null, body },
      include: { user: { select: authorSelect } },
    }),
    prisma.file.update({ where: { id: fileId }, data: { commentsCount: { increment: 1 } } }),
  ]);

  const author = user.name || user.username;
  const link = `/files/${fileId}`;
  if (parent && parent.userId !== user.id && !parent.deletedAt) {
    await notify(parent.userId, { type: "comment.reply", title: `${author} replied to your comment`, body: body.slice(0, 140), link });
  }
  if (file.uploadedById !== user.id && file.uploadedById !== parent?.userId) {
    await notify(file.uploadedById, { type: "file.comment", title: `${author} commented on "${file.title}"`, body: body.slice(0, 140), link });
  }

  return { ...comment, replies: [] };
}

async function deleteComment(commentId, user) {
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment || comment.deletedAt) {
    throw createHttpError("Comment not found", 404);
  }
  // Scope check doubles as the visibility check for moderators.
  await getPublicFile(comment.fileId, user);
  if (comment.userId !== user.id && !canModerate(user)) {
    throw createHttpError("You can only delete your own comments", 403);
  }

  await prisma.$transaction([
    prisma.comment.update({ where: { id: commentId }, data: { deletedAt: new Date() } }),
    prisma.file.update({ where: { id: comment.fileId }, data: { commentsCount: { decrement: 1 } } }),
  ]);
}

module.exports = { addComment, deleteComment, getMyRating, listComments, rateFile, removeRating };
