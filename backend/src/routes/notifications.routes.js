const router = require("express").Router();
const communityController = require("../controllers/community.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.use(requireAuth);
router.get("/", communityController.listNotifications);
router.post("/read-all", communityController.markAllNotificationsRead);
router.post("/:id/read", communityController.markNotificationRead);

module.exports = router;
