const router = require("express").Router();
const bookmarkController = require("../controllers/bookmark.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.get("/", requireAuth, bookmarkController.listBookmarks);
router.post("/:fileId", requireAuth, bookmarkController.toggleBookmark);

module.exports = router;
