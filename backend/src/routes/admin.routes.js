const router = require("express").Router();
const adminController = require("../controllers/admin.controller");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

router.use(requireAuth, requireRole("admin"));

router.post("/import", adminController.importAcademicData);
router.post("/import/preview", adminController.previewImport);
router.get("/audit-logs", adminController.listAuditLogs);
router.get("/audit-logs/actions", adminController.listAuditActions);
router.get("/audit-logs/export", adminController.exportAuditLogs);
router.get("/analytics", adminController.getAnalytics);

router.get("/users", adminController.listUsers);
router.post("/users", adminController.createUser);
router.patch("/users/:id", adminController.updateUser);
router.delete("/users/:id", adminController.deleteUser);
router.patch("/users/:id/role", adminController.updateUserRole);

router.get("/colleges", adminController.listColleges);
router.post("/colleges", adminController.createCollege);
router.patch("/colleges/:id", adminController.updateCollege);
router.delete("/colleges/:id", adminController.deleteCollege);

router.get("/programs", adminController.listPrograms);

router.get("/courses", adminController.listCourses);
router.post("/courses", adminController.createCourse);

router.get("/semesters", adminController.listSemesters);
router.post("/semesters", adminController.createSemester);

router.get("/subjects", adminController.listSubjects);
router.post("/subjects", adminController.createSubject);
router.patch("/subjects/:id", adminController.updateSubject);
router.delete("/subjects/:id", adminController.deleteSubject);

module.exports = router;
