function hasPagination(query = {}) {
  return Object.prototype.hasOwnProperty.call(query, "page")
    || Object.prototype.hasOwnProperty.call(query, "limit");
}

// Defaults differ per area: file lists use 10/50, admin and subject lists use 20/100.
function parsePagination(query = {}, { defaultLimit = 10, maxLimit = 50 } = {}) {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const requestedLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(requestedLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

function buildPaginationMeta(total, page, limit) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    totalCount: total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
    nextPage: page < totalPages ? page + 1 : null,
  };
}

module.exports = { buildPaginationMeta, hasPagination, parsePagination };
