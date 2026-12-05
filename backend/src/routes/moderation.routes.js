const router = require("express").Router();
const moderationController = require("../controllers/moderation.controller");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

router.use(requireAuth, requireRole(["moderator", "admin"]));

router.get("/", moderationController.listFiles);
router.get("/reported", moderationController.listReportedFiles);
router.get("/stale", moderationController.listStaleFiles);
router.get("/users", moderationController.listUsers);
router.patch("/users/:id/privilege", moderationController.updateUserPrivilege);
router.post("/:id/approve", moderationController.approveFile);
router.post("/:id/reject", moderationController.rejectFile);
router.post("/:id/delete", moderationController.deleteFile);
router.post("/:id/ignore", moderationController.ignoreFile);
router.post("/:id/keep", moderationController.keepFile);
router.delete("/:id", moderationController.deleteFile);

router.get("/files", moderationController.listFiles);
router.get("/files/reported", moderationController.listReportedFiles);
router.post("/files/:id/approve", moderationController.approveFile);
router.post("/files/:id/reject", moderationController.rejectFile);
router.post("/files/:id/delete", moderationController.deleteFile);
router.post("/files/:id/ignore", moderationController.ignoreFile);
router.post("/files/:id/keep", moderationController.keepFile);
router.delete("/files/:id", moderationController.deleteFile);

module.exports = router;
