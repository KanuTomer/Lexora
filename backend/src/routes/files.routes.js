const router = require("express").Router();
const fileController = require("../controllers/file.controller");
const { asyncHandler } = require("../middleware/asyncHandler");
const { requireAuth } = require("../middleware/authMiddleware");
const { upload } = require("../middleware/uploadMiddleware");

router.get("/", requireAuth, asyncHandler(fileController.listFiles));
router.post(
  "/upload",
  requireAuth,
  upload.single("file"),
  asyncHandler(fileController.uploadFile),
);
router.get("/:id", requireAuth, asyncHandler(fileController.getFile));
router.patch("/:id", requireAuth, asyncHandler(fileController.updateFile));
router.delete("/:id", requireAuth, asyncHandler(fileController.deleteFile));
router.post("/:id/download", requireAuth, asyncHandler(fileController.downloadFile));

module.exports = router;
