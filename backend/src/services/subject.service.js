const subjectRepository = require("../repositories/subject.repository");
const { getSubjectScope } = require("./tenantScope");
const { createHttpError } = require("../utils/http");
const { buildPaginationMeta, hasPagination, parsePagination } = require("../utils/pagination");

// Admin and subject lists page 20 at a time, up to 100.
const PAGE_OPTIONS = { defaultLimit: 20, maxLimit: 100 };

async function listSubjects(user, query = {}) {
  const filters = { where: getSubjectScope(user) };

  if (!hasPagination(query)) {
    return subjectRepository.findMany(filters);
  }

  const { page, limit, skip, take } = parsePagination(query, PAGE_OPTIONS);
  const [subjects, total] = await Promise.all([
    subjectRepository.findMany({ ...filters, skip, take }),
    subjectRepository.countMany(filters),
  ]);

  return {
    data: subjects,
    meta: buildPaginationMeta(total, page, limit),
  };
}

async function getSubject(id, user) {
  const subject = await subjectRepository.findById(id, { where: getSubjectScope(user) });
  if (!subject) {
    throw createHttpError("Subject not found", 404);
  }
  return subject;
}

module.exports = { listSubjects, getSubject };
