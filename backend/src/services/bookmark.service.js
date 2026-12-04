const bookmarkRepository = require("../repositories/bookmark.repository");
const fileService = require("./file.service");
const { getSubjectScope } = require("./tenantScope");
const { createHttpError } = require("../utils/http");

async function listBookmarks(user) {
  if (!user?.id) {
    throw createHttpError("Authentication required", 400);
  }

  const bookmarks = await bookmarkRepository.findByUser(user.id, { subjectWhere: getSubjectScope(user) });
  return bookmarks.map((bookmark) => bookmark.file);
}

async function toggleBookmark(user, fileId) {
  if (!user?.id || !fileId) {
    throw createHttpError("userId and fileId are required", 400);
  }

  await fileService.getPublicFile(fileId, user);

  const existingBookmark = await bookmarkRepository.findByUserAndFile(user.id, fileId);
  if (existingBookmark) {
    await bookmarkRepository.remove(user.id, fileId);
    return { bookmarked: false, fileId };
  }

  const bookmark = await bookmarkRepository.create(user.id, fileId);
  return { bookmarked: true, file: bookmark.file, fileId };
}

async function removeBookmark(userId, fileId) {
  return bookmarkRepository.remove(userId, fileId);
}

module.exports = { listBookmarks, toggleBookmark, removeBookmark };
