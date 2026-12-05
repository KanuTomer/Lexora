const router = require("express").Router();
const moderatorController = require("../controllers/moderator.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.get("/", requireAuth, moderatorController.listModerators);

module.exports = router;
