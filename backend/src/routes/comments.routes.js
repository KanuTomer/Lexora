const router = require("express").Router();
const communityController = require("../controllers/community.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.delete("/:id", requireAuth, communityController.deleteComment);

module.exports = router;
