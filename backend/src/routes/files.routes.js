const router = require("express").Router();
const fileController = require("../controllers/file.controller");
const { requireAuth } = require("../middleware/authMiddleware");
const { upload } = require("../middleware/uploadMiddleware");

router.get("/", requireAuth, fileController.listFiles);
router.post(
  "/upload",
  requireAuth,
  upload.single("file"),
  fileController.uploadFile,
);
router.get("/:id", requireAuth, fileController.getFile);
router.patch("/:id", requireAuth, fileController.updateFile);
router.delete("/:id", requireAuth, fileController.deleteFile);
router.post("/:id/download", requireAuth, fileController.downloadFile);

module.exports = router;
