const router = require("express").Router();
const fileController = require("../controllers/file.controller");
const { asyncHandler } = require("../middleware/asyncHandler");
const { requireAuth } = require("../middleware/authMiddleware");

router.get("/", requireAuth, asyncHandler(fileController.searchFiles));

module.exports = router;
