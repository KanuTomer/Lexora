const adminInsightsService = require("../services/adminInsights.service");
const adminService = require("../services/admin.service");

function sendList(res, result) {
  if (result?.meta) {
    res.json(result);
    return;
  }
  res.json({ data: result });
}

async function listUsers(req, res) {
  const users = await adminService.listUsers(req.query);
  sendList(res, users);
}

async function createUser(req, res) {
  const user = await adminService.createUser(req.user.id, req.body);
  res.status(201).json({ data: user });
}

async function updateUser(req, res) {
  const user = await adminService.updateUser(req.user.id, req.params.id, req.body);
  res.json({ data: user });
}

async function deleteUser(req, res) {
  const user = await adminService.deleteUser(req.user.id, req.params.id);
  res.json({ data: user });
}

async function updateUserRole(req, res) {
  const user = await adminService.updateUserRoleWithActor(req.user.id, req.params.id, req.body.role);
  res.json({ data: user });
}

async function listColleges(req, res) {
  const colleges = await adminService.listColleges(req.query);
  sendList(res, colleges);
}

async function createCollege(req, res) {
  const college = await adminService.createCollege(req.user.id, req.body);
  res.status(201).json({ data: college });
}

async function updateCollege(req, res) {
  const college = await adminService.updateCollege(req.user.id, req.params.id, req.body);
  res.json({ data: college });
}

async function deleteCollege(req, res) {
  const college = await adminService.deleteCollege(req.user.id, req.params.id);
  res.json({ data: college });
}

async function listPrograms(req, res) {
  const programs = await adminService.listPrograms(req.query);
  sendList(res, programs);
}

async function listCourses(req, res) {
  const courses = await adminService.listCourses(req.query);
  sendList(res, courses);
}

async function createCourse(req, res) {
  const course = await adminService.createCourse(req.user.id, req.body);
  res.status(201).json({ data: course });
}

async function listSemesters(req, res) {
  const semesters = await adminService.listSemesters(req.query);
  sendList(res, semesters);
}

async function createSemester(req, res) {
  const semester = await adminService.createSemester(req.user.id, req.body);
  res.status(201).json({ data: semester });
}

async function listSubjects(req, res) {
  const subjects = await adminService.listSubjects(req.query);
  sendList(res, subjects);
}

async function createSubject(req, res) {
  const subject = await adminService.createSubject(req.user.id, req.body);
  res.status(201).json({ data: subject });
}

async function updateSubject(req, res) {
  const subject = await adminService.updateSubject(req.user.id, req.params.id, req.body);
  res.json({ data: subject });
}

async function deleteSubject(req, res) {
  const subject = await adminService.deleteSubject(req.user.id, req.params.id);
  res.json({ data: subject });
}

async function previewImport(req, res) {
  res.json({ data: await adminInsightsService.previewImport(req.body) });
}

async function listAuditLogs(req, res) {
  res.json(await adminInsightsService.listAuditLogs(req.query));
}

async function exportAuditLogs(req, res) {
  const { csv, truncated } = await adminInsightsService.exportAuditLogsCsv(req.query);
  const day = adminInsightsService.istTimestamp(new Date()).slice(0, 10);
  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="lexora-audit-${day}.csv"`,
    "Cache-Control": "no-store",
    "X-Export-Truncated": String(truncated),
  });
  // A byte-order mark so Excel reads the file as UTF-8.
  res.send(`\uFEFF${csv}`);
}

async function listAuditActions(req, res) {
  res.json({ data: await adminInsightsService.listAuditActions() });
}

async function getAnalytics(req, res) {
  res.json({ data: await adminInsightsService.getAnalytics() });
}

async function importAcademicData(req, res) {
  const result = await adminService.importAcademicData(req.user.id, req.body);
  res.status(201).json({ data: result });
}

module.exports = {
  getAnalytics,
  exportAuditLogs,
  listAuditActions,
  listAuditLogs,
  previewImport,
  createCollege,
  createCourse,
  createSemester,
  createSubject,
  createUser,
  deleteCollege,
  deleteSubject,
  deleteUser,
  importAcademicData,
  listColleges,
  listCourses,
  listPrograms,
  listSemesters,
  listSubjects,
  listUsers,
  updateCollege,
  updateSubject,
  updateUser,
  updateUserRole,
};
