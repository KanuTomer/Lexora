const router = require("express").Router();
const userController = require("../controllers/user.controller");
const { requireAuth } = require("../middleware/authMiddleware");
const { avatarUpload } = require("../middleware/uploadMiddleware");

router.get("/", requireAuth, userController.listUsers);
router.get("/me", requireAuth, userController.getMe);
router.patch("/me", requireAuth, userController.updateMe);
router.patch("/me/details", requireAuth, userController.updateDetails);
router.patch(
  "/me/avatar",
  requireAuth,
  avatarUpload.single("avatar"),
  userController.updateAvatar,
);
router.get("/:userId", userController.getUser);

module.exports = router;
