const prisma = require("../prismaClient");
const { buildPaginationMeta, parsePagination } = require("../utils/pagination");
const { validateImportPayload } = require("./admin.service");

// Dry run of POST /admin/import: validates the payload the same way and reports, row by
// row, what would be created, renamed or left alone. Nothing is written.
async function previewImport(payload = {}) {
  const data = validateImportPayload(payload);
  const college = await prisma.college.findUnique({ where: { slug: data.college.slug } });
  const result = {
    college: { ...data.college, status: !college ? "new" : college.name === data.college.name ? "existing" : "renamed", currentName: college?.name ?? null },
    courses: [],
    totals: { new: 0, existing: 0, renamed: 0 },
  };
  const count = (status) => {
    result.totals[status] += 1;
    return status;
  };
  count(result.college.status);

  for (const courseInput of data.courses) {
    const course = college
      ? await prisma.course.findUnique({ where: { collegeId_code: { collegeId: college.id, code: courseInput.code } } })
      : null;
    const courseStatus = !course ? "new" : course.name === courseInput.name ? "existing" : "renamed";
    const coursePreview = { code: courseInput.code, name: courseInput.name, currentName: course?.name ?? null, status: count(courseStatus), semesters: [] };

    for (const semesterInput of courseInput.semesters) {
      const semester = course
        ? await prisma.semester.findUnique({ where: { courseId_number: { courseId: course.id, number: semesterInput.number } } })
        : null;
      const existingSubjects = semester
        ? await prisma.subject.findMany({ where: { courseId: course.id, semesterId: semester.id }, select: { subjectCode: true, subjectName: true } })
        : [];
      const byCode = new Map(existingSubjects.map((subject) => [subject.subjectCode, subject]));

      coursePreview.semesters.push({
        number: semesterInput.number,
        status: count(semester ? "existing" : "new"),
        subjects: semesterInput.subjects.map((subjectInput) => {
          const existing = byCode.get(subjectInput.subjectCode);
          const status = !existing ? "new" : existing.subjectName === subjectInput.subjectName ? "existing" : "renamed";
          return { ...subjectInput, currentName: existing?.subjectName ?? null, status: count(status) };
        }),
      });
    }
    result.courses.push(coursePreview);
  }

  return result;
}

// Shared by the list and the CSV export: action is a prefix ("moderation." or a full
// action), actorId a user id or "automation" for entries without an actor.
function auditWhere(query = {}) {
  return {
    ...(query.action ? { action: { startsWith: String(query.action) } } : {}),
    ...(query.actorId === "automation" ? { actorId: null } : query.actorId ? { actorId: String(query.actorId) } : {}),
  };
}

async function listAuditLogs(query = {}) {
  const { page, limit, skip, take } = parsePagination(query, { defaultLimit: 25, maxLimit: 100 });
  const where = auditWhere(query);
  const [data, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
      include: { actor: { select: { id: true, username: true, name: true, role: true } } },
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
}

const AUDIT_EXPORT_LIMIT = 10000;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const FORMULA_START = new Set(["=", "+", "-", "@", "\t", "\r"]);

// One CSV field: quoted when needed, and prefixed with ' when a spreadsheet would
// otherwise read it as a formula.
function csvField(value) {
  if (value === null || value === undefined) return "";
  let text = typeof value === "string" ? value : JSON.stringify(value);
  if (FORMULA_START.has(text[0])) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function istTimestamp(date) {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 19).replace("T", " ");
}

// The filtered audit log as CSV, newest first, at most AUDIT_EXPORT_LIMIT rows.
async function exportAuditLogsCsv(query = {}) {
  const rows = await prisma.auditLog.findMany({
    where: auditWhere(query),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: AUDIT_EXPORT_LIMIT,
    include: { actor: { select: { username: true, role: true } } },
  });
  const header = ["time_ist", "time_utc", "action", "actor", "actor_role", "target_id", "metadata"];
  const lines = rows.map((row) =>
    [
      istTimestamp(row.createdAt),
      row.createdAt.toISOString(),
      row.action,
      row.actorId ? row.actor?.username ?? row.actorId : "automation",
      row.actor?.role ?? "",
      row.targetId,
      row.metadata ?? "",
    ]
      .map(csvField)
      .join(","),
  );
  return { csv: [header.join(","), ...lines].join("\r\n") + "\r\n", count: rows.length, truncated: rows.length === AUDIT_EXPORT_LIMIT };
}

async function listAuditActions() {
  const rows = await prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" } });
  return rows.map((row) => row.action);
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Dashboard numbers. Days are counted in IST, where Lexora's users are.
async function getAnalytics() {
  const now = Date.now();
  const since7 = new Date(now - 7 * DAY_MS);
  const since30 = new Date(now - 30 * DAY_MS);
  const activeUser = { deletedAt: null };

  const [
    users,
    newUsers,
    active7,
    active30,
    statusCounts,
    uploads30,
    downloads,
    ratings,
    comments,
    uploadsByDay,
    topFiles,
    topSubjects,
  ] = await Promise.all([
    prisma.user.count({ where: activeUser }),
    prisma.user.count({ where: { ...activeUser, createdAt: { gte: since30 } } }),
    prisma.user.count({ where: { ...activeUser, lastActiveAt: { gte: since7 } } }),
    prisma.user.count({ where: { ...activeUser, lastActiveAt: { gte: since30 } } }),
    prisma.file.groupBy({ by: ["status"], _count: true }),
    prisma.file.count({ where: { createdAt: { gte: since30 } } }),
    prisma.file.aggregate({ _sum: { downloads: true } }),
    prisma.rating.count(),
    prisma.comment.count({ where: { deletedAt: null } }),
    prisma.$queryRaw`
      SELECT to_char(day, 'YYYY-MM-DD') AS date, count(f.id)::int AS uploads
      FROM generate_series(
        (now() AT TIME ZONE 'Asia/Kolkata')::date - 29,
        (now() AT TIME ZONE 'Asia/Kolkata')::date,
        interval '1 day'
      ) AS day
      LEFT JOIN files f ON (f."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date = day::date
      GROUP BY day
      ORDER BY day
    `,
    prisma.file.findMany({
      where: { status: "approved" },
      orderBy: [{ downloads: "desc" }, { createdAt: "desc" }],
      take: 5,
      select: { id: true, title: true, downloads: true, subject: { select: { subjectCode: true, subjectName: true } } },
    }),
    prisma.subject.findMany({
      orderBy: { files: { _count: "desc" } },
      take: 5,
      select: {
        id: true,
        subjectCode: true,
        subjectName: true,
        course: { select: { code: true } },
        _count: { select: { files: { where: { status: "approved" } } } },
      },
    }),
  ]);

  const files = Object.fromEntries(statusCounts.map((row) => [row.status, row._count]));
  return {
    users: { total: users, newLast30Days: newUsers, activeLast7Days: active7, activeLast30Days: active30 },
    files: {
      approved: files.approved ?? 0,
      pending: files.pending ?? 0,
      rejected: files.rejected ?? 0,
      uploadsLast30Days: uploads30,
      downloads: downloads._sum.downloads ?? 0,
    },
    community: { ratings, comments },
    uploadsByDay,
    topFiles,
    topSubjects: topSubjects
      .map(({ _count, ...subject }) => ({ ...subject, files: _count.files }))
      .filter((subject) => subject.files > 0),
  };
}

module.exports = { exportAuditLogsCsv, getAnalytics, istTimestamp, listAuditActions, listAuditLogs, previewImport };
