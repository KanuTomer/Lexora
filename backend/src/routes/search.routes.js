const router = require("express").Router();
const fileController = require("../controllers/file.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.get("/", requireAuth, fileController.searchFiles);

module.exports = router;
