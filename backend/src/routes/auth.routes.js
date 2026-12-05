const router = require("express").Router();
const authController = require("../controllers/auth.controller");
const { authLimiter } = require("../middleware/rateLimiter");
const { signupAvatarUpload } = require("../middleware/uploadMiddleware");

router.post("/signup", authLimiter, signupAvatarUpload.single("avatar"), authController.signup);
router.post("/login", authLimiter, authController.login);

module.exports = router;
