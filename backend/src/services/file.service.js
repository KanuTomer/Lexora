const crypto = require("crypto");
const auditService = require("./audit.service");
const { destroyAsset, uploadBuffer } = require("./cloudinary.service");
const fileRepository = require("../repositories/file.repository");
const reportRepository = require("../repositories/report.repository");
const subjectRepository = require("../repositories/subject.repository");
const userRepository = require("../repositories/user.repository");
const { assertSubjectInScope, getSubjectScope } = require("./tenantScope");
const { ALLOWED_FORMATS_LABEL, formatFromFilename, isAcceptedUpload, matchesSignature } = require("../utils/fileFormats");
const { createHttpError } = require("../utils/http");
const { isEmailEnabled } = require("./email.service");
const { notify } = require("./notification.service");
const { buildPaginationMeta, parsePagination } = require("../utils/pagination");

const allowedFileTypes = new Set(["notes", "assignment", "test-paper", "syllabus"]);
const allowedSorts = new Set(["recent", "oldest", "downloads", "rating"]);
const allowedSearchSorts = new Set(["relevance", "recent", "downloads", "rating"]);
const allowedStatuses = new Set(["pending", "approved", "rejected"]);

async function validateSubject(subjectId, user) {
  const subject = await subjectRepository.findById(subjectId, { where: getSubjectScope(user) });
  if (!subject) {
    throw createHttpError("Subject not found", 404);
  }
  assertSubjectInScope(subject, user);
  return subject;
}

async function hasCatalogPlacementInScope(subjectCatalogId, user) {
  if (!subjectCatalogId) {
    return false;
  }

  const subject = await subjectRepository.findFirst({
    where: {
      subjectCatalogId,
      ...getSubjectScope(user),
    },
  });
  return Boolean(subject);
}

const orderings = {
  recent: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  downloads: [{ downloads: "desc" }, { createdAt: "desc" }, { id: "desc" }],
  // Unrated files (average 0) sort last; among equal averages, more ratings win.
  rating: [{ ratingAverage: "desc" }, { ratingCount: "desc" }, { createdAt: "desc" }, { id: "desc" }],
};

function getOrderBy(sort) {
  return orderings[sort] ?? orderings.recent;
}

function canModerate(user) {
  return user?.role === "moderator" || user?.role === "admin";
}

async function validateUploader(uploadedById) {
  if (!uploadedById) {
    throw createHttpError("Authentication required", 401);
  }

  const user = await userRepository.findById(uploadedById, { includeEmail: true });
  if (!user) {
    throw createHttpError("Uploader user not found", 404);
  }

  // Only enforced when email can actually be sent, otherwise nobody could verify.
  if (isEmailEnabled() && !user.emailVerifiedAt) {
    throw createHttpError("Verify your email address before uploading", 403);
  }

  return user;
}

function hashBuffer(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

async function resolveStoredAsset(file, format) {
  const contentHash = hashBuffer(file.buffer);
  const existingAsset = await fileRepository.findAssetByHash(contentHash);
  if (existingAsset) {
    return {
      assetId: existingAsset.id,
      contentHash,
      fileUrl: existingAsset.fileUrl,
      publicId: existingAsset.publicId,
      deduplicated: true,
    };
  }

  let uploadResult;
  try {
    uploadResult = await uploadBuffer(file.buffer, "lexora/files", { format });
    if (process.env.NODE_ENV !== "production") {
      console.log("Cloudinary file upload succeeded", {
        originalName: file.originalname,
        publicId: uploadResult.public_id,
        contentHash,
      });
    }
  } catch (cloudinaryError) {
    console.error("Cloudinary file upload failed", cloudinaryError);
    throw createHttpError("Upload failed. Please try again.", 502);
  }

  try {
    const asset = await fileRepository.createAsset({
      contentHash,
      fileUrl: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      size: file.size,
      mimeType: file.mimetype,
    });

    return {
      assetId: asset.id,
      contentHash,
      fileUrl: asset.fileUrl,
      publicId: asset.publicId,
      deduplicated: false,
    };
  } catch (error) {
    if (error.code === "P2002") {
      const racedAsset = await fileRepository.findAssetByHash(contentHash);
      if (racedAsset) {
        await destroyAsset(uploadResult.public_id).catch((destroyError) => {
          console.error("Failed to clean up duplicate Cloudinary asset", destroyError);
        });
        return {
          assetId: racedAsset.id,
          contentHash,
          fileUrl: racedAsset.fileUrl,
          publicId: racedAsset.publicId,
          deduplicated: true,
        };
      }
    }

    await destroyAsset(uploadResult.public_id).catch((destroyError) => {
      console.error("Failed to clean up Cloudinary asset after asset create failure", destroyError);
    });
    throw error;
  }
}

async function uploadFile({ body, file, user, req }) {
  if (!file) {
    throw createHttpError("File is required", 400);
  }

  const format = formatFromFilename(file.originalname);
  if (!format || !isAcceptedUpload(file.originalname, file.mimetype) || !matchesSignature(format, file.buffer)) {
    throw createHttpError(`Invalid file type. Upload a ${ALLOWED_FORMATS_LABEL} file.`, 400);
  }

  const { title, subjectId, fileType } = body;
  const missingFields = ["title", "subjectId", "fileType"].filter((field) => !body[field]);
  if (missingFields.length > 0) {
    throw createHttpError("Missing required upload fields", 400, { missingFields });
  }

  if (!allowedFileTypes.has(fileType)) {
    throw createHttpError("Invalid file type", 400, {
      allowedFileTypes: Array.from(allowedFileTypes),
    });
  }

  const uploader = await validateUploader(user?.id);
  const subject = await validateSubject(subjectId, uploader);
  const storedAsset = await resolveStoredAsset(file, format);

  return fileRepository.create({
    title,
    fileUrl: storedAsset.fileUrl,
    publicId: storedAsset.publicId,
    contentHash: storedAsset.contentHash,
    assetId: storedAsset.assetId,
    fileType,
    format,
    size: file.size,
    status: uploader.uploadPrivilege === "trusted" ? "approved" : "pending",
    subjectId,
    subjectCatalogId: subject.subjectCatalogId ?? null,
    uploadedById: user.id,
  });
}

// Listings show approved files only, except to moderators and to uploaders listing their
// own files, who see every status (what is still waiting for review, what was rejected).
function resolveStatusFilter(query, user) {
  const isOwnListing = Boolean(user?.id) && query.uploadedById === user.id;
  // status is an enum column, so an unknown value would fail inside Prisma as a 500.
  if (query.status && !allowedStatuses.has(query.status)) {
    throw createHttpError("Invalid status filter", 400);
  }
  if (canModerate(user)) {
    return query.status ?? (isOwnListing ? undefined : "approved");
  }
  if (isOwnListing) {
    return allowedStatuses.has(query.status) ? query.status : undefined;
  }
  return "approved";
}

async function listFiles(query, user) {
  const { page, limit, skip, take } = parsePagination(query);
  const sort = allowedSorts.has(query.sort) ? query.sort : "recent";
  const subjectWhere = getSubjectScope(user);

  if (query.fileType && !allowedFileTypes.has(query.fileType)) {
    throw createHttpError("Invalid file type", 400, {
      allowedFileTypes: Array.from(allowedFileTypes),
    });
  }

  const subject = query.subjectId ? await validateSubject(query.subjectId, user) : null;
  const shouldUseSharedCatalog = Boolean(subject?.subjectCatalogId);

  const filters = {
    subjectId: shouldUseSharedCatalog ? undefined : query.subjectId,
    subjectCatalogId: shouldUseSharedCatalog ? subject.subjectCatalogId : undefined,
    semesterId: query.semesterId,
    uploadedById: query.uploadedById,
    fileType: query.fileType,
    status: resolveStatusFilter(query, user),
    isStale: query.isStale,
    subjectWhere: shouldUseSharedCatalog ? undefined : subjectWhere,
    orderBy: getOrderBy(sort),
    skip,
    take,
  };

  const [files, total] = await Promise.all([
    fileRepository.findMany(filters),
    fileRepository.countMany(filters),
  ]);

  return {
    data: files,
    meta: buildPaginationMeta(total, page, limit),
  };
}

async function listReportedFiles(query, user) {
  const { page, limit, skip, take } = parsePagination(query);
  const orderBy = query.sort === "recent"
    ? [{ updatedAt: "desc" }, { id: "desc" }]
    : [{ reportsCount: "desc" }, { updatedAt: "desc" }, { id: "desc" }];
  const subjectWhere = getSubjectScope(user);
  const [files, total] = await Promise.all([
    fileRepository.findReported({ subjectWhere, orderBy, skip, take }),
    fileRepository.countReported({ subjectWhere }),
  ]);
  const recentReports = await reportRepository.findRecentByFileIds(files.map((file) => file.id));
  const reportReasonsByFile = new Map();
  for (const report of recentReports) {
    const reasons = reportReasonsByFile.get(report.fileId) ?? [];
    reasons.push(report.reason);
    reportReasonsByFile.set(report.fileId, reasons);
  }

  return {
    data: files.map((file) => {
      const reasons = reportReasonsByFile.get(file.id) ?? [];
      const reasonCounts = reasons.reduce((counts, reason) => {
        counts[reason] = (counts[reason] ?? 0) + 1;
        return counts;
      }, {});
      const topReason = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

      return {
        ...file,
        reportReasons: reasons,
        topReason,
      };
    }),
    meta: buildPaginationMeta(total, page, limit),
  };
}

async function listStaleFiles(query, user) {
  const { page, limit, skip, take } = parsePagination(query);
  const orderBy = query.sort === "recent"
    ? [{ updatedAt: "desc" }, { id: "desc" }]
    : [{ updatedAt: "asc" }, { id: "asc" }];
  const subjectWhere = getSubjectScope(user);
  const [files, total] = await Promise.all([
    fileRepository.findStale({ subjectWhere, orderBy, skip, take }),
    fileRepository.countStale({ subjectWhere }),
  ]);

  return {
    data: files,
    meta: buildPaginationMeta(total, page, limit),
  };
}

async function getFile(id, user) {
  const file = await fileRepository.findById(id);
  if (!file) {
    throw createHttpError("File not found", 404);
  }
  if (user) {
    try {
      assertSubjectInScope(file.subject, user);
    } catch (error) {
      if (!(await hasCatalogPlacementInScope(file.subjectCatalogId, user))) {
        throw createHttpError("File not found", 404);
      }
    }
  }
  return file;
}

async function getPublicFile(id, user) {
  const file = await getFile(id, user);
  if (file.status !== "approved") {
    throw createHttpError("File not found", 404);
  }
  return file;
}

// Today's date in IST as a UTC midnight, the form a DATE column round-trips.
function istDay(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
}

async function incrementDownloadCount(id, user) {
  const file = await getPublicFile(id, user);
  return (await fileRepository.recordDownload(id, user.id, istDay())) ?? file;
}

function ensureOwner(file, userId) {
  if (!userId) {
    throw createHttpError("Authentication required", 401);
  }

  if (file.uploadedById !== userId) {
    throw createHttpError("Forbidden", 403);
  }
}

async function updateFile(id, payload, userId) {
  const file = await getFile(id);
  ensureOwner(file, userId);

  const data = {};
  if (Object.prototype.hasOwnProperty.call(payload, "title")) {
    if (!payload.title?.trim()) {
      throw createHttpError("Title is required", 400);
    }
    data.title = payload.title.trim();
  }

  if (Object.prototype.hasOwnProperty.call(payload, "fileType")) {
    if (!allowedFileTypes.has(payload.fileType)) {
      throw createHttpError("Invalid file type", 400, {
        allowedFileTypes: Array.from(allowedFileTypes),
      });
    }
    data.fileType = payload.fileType;
  }

  if (Object.keys(data).length === 0) {
    throw createHttpError("No editable fields provided", 400, {
      editableFields: ["title", "fileType"],
    });
  }

  return fileRepository.updateById(id, data);
}

async function deleteFile(id, userId) {
  const file = await getFile(id);
  ensureOwner(file, userId);

  await deleteFileRecordAndAsset(file);
}

async function deleteFileRecordAndAsset(file) {
  const { orphanedPublicId } = await fileRepository.deleteWithOrphanedAsset(file);

  if (orphanedPublicId) {
    await destroyAsset(orphanedPublicId).catch((error) => {
      console.error("Failed to delete Cloudinary asset", error);
    });
  }
}

async function deleteFileAsModerator(id, actor) {
  const file = await getFile(id, actor);
  await auditService.logAction({
    action: "moderation.file.deleted",
    actorId: actor.id,
    targetId: file.id,
    metadata: { status: file.status, reportsCount: file.reportsCount },
  });
  await deleteFileRecordAndAsset(file);
}

async function approveFileAsModerator(id, actor) {
  const file = await getFile(id, actor);
  await reportRepository.clearForFile(file.id);
  const updatedFile = await fileRepository.updateById(file.id, {
    status: "approved",
    reportsCount: 0,
    rejectionReason: null,
    moderatedAt: new Date(),
    moderatorId: actor.id,
  });
  await auditService.logAction({
    action: "moderation.file.approved",
    actorId: actor.id,
    targetId: file.id,
    metadata: { previousStatus: file.status },
  });
  if (file.status !== "approved") {
    await notify(file.uploadedById, {
      type: "file.approved",
      title: `"${file.title}" was approved`,
      body: "It's now visible to everyone in your course.",
      link: `/files/${file.id}`,
    });
  }
  return updatedFile;
}

async function rejectFileAsModerator(id, actor, reason) {
  const file = await getFile(id, actor);
  await reportRepository.clearForFile(file.id);
  const updatedFile = await fileRepository.updateById(file.id, {
    status: "rejected",
    reportsCount: 0,
    rejectionReason: typeof reason === "string" && reason.trim() ? reason.trim() : null,
    moderatedAt: new Date(),
    moderatorId: actor.id,
  });
  await auditService.logAction({
    action: "moderation.file.rejected",
    actorId: actor.id,
    targetId: file.id,
    metadata: { previousStatus: file.status, reason: updatedFile.rejectionReason },
  });
  await notify(file.uploadedById, {
    type: "file.rejected",
    title: `"${file.title}" was not approved`,
    body: updatedFile.rejectionReason ?? "A moderator rejected this upload.",
    link: "/profile",
  });
  return updatedFile;
}

async function ignoreReportsAsModerator(id, actor) {
  const file = await getFile(id, actor);
  await reportRepository.clearForFile(file.id);
  const refreshedFile = await fileRepository.findById(file.id);
  await auditService.logAction({
    action: "moderation.file.ignored",
    actorId: actor.id,
    targetId: file.id,
    metadata: { reportsCount: file.reportsCount },
  });
  return refreshedFile;
}

async function keepStaleFileAsModerator(id, actor) {
  const file = await getFile(id, actor);
  const updatedFile = await fileRepository.updateById(file.id, { isStale: false });
  await auditService.logAction({
    action: "moderation.file.kept",
    actorId: actor.id,
    targetId: file.id,
    metadata: { isStale: false },
  });
  return updatedFile;
}

// Turns free text into a prefix tsquery: "data struct" -> "data:* & struct:*". Only
// letters and digits survive, so user input can never form tsquery syntax.
function toPrefixTsQuery(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.slice(0, 8).map((word) => `${word}:*`).join(" & ");
}

// Optional search filters: file type, subject and semester. A subject that shares a
// catalog entry matches every file of that catalog subject, as on the subject page.
async function buildSearchFilters(query, user, subjectWhere) {
  const filters = [];
  if (query.fileType) {
    if (!allowedFileTypes.has(query.fileType)) {
      throw createHttpError("Invalid file type", 400, { allowedFileTypes: Array.from(allowedFileTypes) });
    }
    filters.push({ fileType: query.fileType });
  }
  if (query.subjectId) {
    const subject = await validateSubject(query.subjectId, user);
    filters.push(subject.subjectCatalogId ? { subjectCatalogId: subject.subjectCatalogId } : { subjectId: subject.id });
  }
  if (query.semesterId) {
    const semesterWhere = { ...subjectWhere, semesterId: query.semesterId };
    filters.push({ OR: [{ subject: semesterWhere }, { subjectCatalog: { subjects: { some: semesterWhere } } }] });
  }
  return filters;
}

async function searchFiles(query, user) {
  const q = query.q?.trim();
  const { page, limit, skip, take } = parsePagination(query);
  const sort = allowedSearchSorts.has(query.sort) ? query.sort : "relevance";
  const subjectWhere = getSubjectScope(user);
  const tsQuery = q ? toPrefixTsQuery(q) : "";

  if (!tsQuery) {
    return {
      data: [],
      meta: buildPaginationMeta(0, page, limit),
    };
  }

  const filters = await buildSearchFilters(query, user, subjectWhere);
  const codePattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const matches = await fileRepository.rankSearchMatches(tsQuery, codePattern);
  const where = {
    id: { in: matches.map((match) => match.id) },
    AND: [
      ...(Object.keys(subjectWhere).length > 0
        ? [{ OR: [{ subject: subjectWhere }, { subjectCatalog: { subjects: { some: subjectWhere } } }] }]
        : []),
      ...filters,
    ],
  };

  if (sort !== "relevance") {
    const [files, total] = await Promise.all([
      fileRepository.searchMany({ where, orderBy: getOrderBy(sort), skip, take }),
      fileRepository.countSearch(where),
    ]);
    return { data: files, meta: buildPaginationMeta(total, page, limit) };
  }

  // Relevance order comes from the ranked ids; scope them, then load one page.
  const scopedIds = new Set((await fileRepository.searchMany({ where, select: { id: true } })).map((file) => file.id));
  const pageIds = matches.map((match) => match.id).filter((id) => scopedIds.has(id)).slice(skip, skip + take);
  const files = await fileRepository.searchMany({ where: { id: { in: pageIds } } });
  const byId = new Map(files.map((file) => [file.id, file]));

  return {
    data: pageIds.map((id) => byId.get(id)).filter(Boolean),
    meta: buildPaginationMeta(scopedIds.size, page, limit),
  };
}

module.exports = {
  uploadFile,
  listFiles,
  listReportedFiles,
  listStaleFiles,
  searchFiles,
  getFile,
  getPublicFile,
  incrementDownloadCount,
  istDay,
  updateFile,
  deleteFile,
  deleteFileAsModerator,
  approveFileAsModerator,
  rejectFileAsModerator,
  ignoreReportsAsModerator,
  keepStaleFileAsModerator,
};
