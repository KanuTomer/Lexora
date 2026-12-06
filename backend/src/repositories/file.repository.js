const prisma = require("../prismaClient");

const include = {
  subject: {
    include: {
      semester: { select: { id: true, number: true } },
      course: { select: { id: true, name: true, code: true, collegeId: true } },
      catalog: { select: { id: true, collegeId: true, subjectCode: true, canonicalName: true } },
    },
  },
  subjectCatalog: { select: { id: true, collegeId: true, subjectCode: true, canonicalName: true } },
  uploadedBy: { select: { id: true, username: true, name: true, role: true, avatarUrl: true } },
};

function buildWhere(filters = {}) {
  const subjectWhere = {
    ...(filters.subjectWhere ?? {}),
    ...(filters.semesterId ? { semesterId: filters.semesterId } : {}),
  };
  const subjectAccessWhere = Object.keys(subjectWhere).length > 0
    ? {
        OR: [
          { subject: subjectWhere },
          { subjectCatalog: { subjects: { some: subjectWhere } } },
        ],
      }
    : {};

  return {
    subjectId: filters.subjectId,
    subjectCatalogId: filters.subjectCatalogId,
    uploadedById: filters.uploadedById,
    fileType: filters.fileType,
    status: filters.status,
    isStale: filters.isStale,
    ...subjectAccessWhere,
  };
}

function findMany(filters = {}) {
  const where = buildWhere(filters);

  return prisma.file.findMany({
    where,
    orderBy: filters.orderBy ?? { createdAt: "desc" },
    skip: filters.skip,
    take: filters.take,
    include,
  });
}

function countMany(filters = {}) {
  return prisma.file.count({ where: buildWhere(filters) });
}

function searchMany(filters = {}) {
  return prisma.file.findMany({
    where: filters.where,
    orderBy: filters.orderBy ?? { createdAt: "desc" },
    skip: filters.skip,
    take: filters.take,
    ...(filters.select ? { select: filters.select } : { include }),
  });
}

function countSearch(where) {
  return prisma.file.count({ where });
}

// Full-text match over the title (weight A), subject and catalog codes and names (B) and
// the uploader's name (C). Returns approved file ids with their rank, best first. The
// caller applies tenant scope with Prisma, so the scope rules live in one place.
// codePattern is an ILIKE pattern so a partial subject code ("209") still matches "CS209".
function rankSearchMatches(tsQuery, codePattern) {
  return prisma.$queryRaw`
    SELECT f.id, ts_rank(d.doc, q.query) AS rank
    FROM files f
    JOIN subjects s ON s.id = f."subjectId"
    LEFT JOIN subject_catalogs c ON c.id = f."subjectCatalogId"
    JOIN users u ON u.id = f."uploadedById"
    CROSS JOIN LATERAL (
      SELECT
        setweight(to_tsvector('simple', coalesce(f.title, '')), 'A') ||
        setweight(to_tsvector('simple', concat_ws(' ', s."subjectCode", s."subjectName", c."subjectCode", c."canonicalName")), 'B') ||
        setweight(to_tsvector('simple', concat_ws(' ', u.name, u.username)), 'C') AS doc
    ) d
    CROSS JOIN to_tsquery('simple', ${tsQuery}) AS q(query)
    WHERE f.status = 'approved'
      AND (d.doc @@ q.query OR s."subjectCode" ILIKE ${codePattern} OR c."subjectCode" ILIKE ${codePattern})
    ORDER BY rank DESC, f."createdAt" DESC, f.id DESC
  `;
}

function findReported(filters = {}) {
  return prisma.file.findMany({
    where: {
      ...buildWhere({ subjectWhere: filters.subjectWhere }),
      reportsCount: { gt: 0 },
    },
    orderBy: filters.orderBy ?? { reportsCount: "desc" },
    skip: filters.skip,
    take: filters.take,
    include,
  });
}

function countReported(filters = {}) {
  return prisma.file.count({
    where: {
      ...buildWhere({ subjectWhere: filters.subjectWhere }),
      reportsCount: { gt: 0 },
    },
  });
}

function findStale(filters = {}) {
  return prisma.file.findMany({
    where: buildWhere({ subjectWhere: filters.subjectWhere, isStale: true }),
    orderBy: filters.orderBy ?? { updatedAt: "asc" },
    skip: filters.skip,
    take: filters.take,
    include,
  });
}

function countStale(filters = {}) {
  return prisma.file.count({ where: buildWhere({ subjectWhere: filters.subjectWhere, isStale: true }) });
}

function findById(id, filters = {}) {
  const scopedWhere = buildWhere(filters);
  return prisma.file.findFirst({ where: { id, ...scopedWhere }, include });
}

function create(data) {
  return prisma.file.create({ data, include });
}

function findAssetByHash(contentHash) {
  return prisma.fileAsset.findUnique({ where: { contentHash } });
}

async function createAsset(data) {
  return prisma.fileAsset.create({ data });
}

// Counts a download once per user, file and day: the day row and the counter change
// together, and a repeat on the same day changes neither. Returns the updated file, or
// null when the download was already counted.
function recordDownload(fileId, userId, day) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.fileDownload.createMany({ data: [{ fileId, userId, day }], skipDuplicates: true });
    if (count === 0) {
      return null;
    }
    return tx.file.update({ where: { id: fileId }, data: { downloads: { increment: 1 } }, include });
  });
}

function updateById(id, data) {
  return prisma.file.update({
    where: { id },
    data,
    include,
  });
}

// Deletes a file and, when it was the last reference to its FileAsset, the asset row
// too, in one transaction. Returns the asset publicId to destroy in Cloudinary, if any.
function deleteWithOrphanedAsset(file) {
  return prisma.$transaction(async (tx) => {
    await tx.file.delete({ where: { id: file.id } });
    if (!file.assetId) {
      return { orphanedPublicId: file.publicId ?? null };
    }

    const remaining = await tx.file.count({ where: { assetId: file.assetId } });
    if (remaining > 0) {
      return { orphanedPublicId: null };
    }

    const asset = await tx.fileAsset.delete({ where: { id: file.assetId }, select: { publicId: true } });
    return { orphanedPublicId: asset.publicId };
  });
}

module.exports = {
  findMany,
  countMany,
  searchMany,
  countSearch,
  rankSearchMatches,
  findReported,
  countReported,
  findStale,
  countStale,
  findById,
  findAssetByHash,
  create,
  createAsset,
  recordDownload,
  updateById,
  deleteWithOrphanedAsset,
};
