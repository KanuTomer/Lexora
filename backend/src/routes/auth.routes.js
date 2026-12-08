const router = require("express").Router();
const authController = require("../controllers/auth.controller");
const { requireAuth } = require("../middleware/authMiddleware");
const { authLimiter } = require("../middleware/rateLimiter");
const { signupAvatarUpload } = require("../middleware/uploadMiddleware");

router.post("/signup", authLimiter, signupAvatarUpload.single("avatar"), authController.signup);
router.post("/login", authLimiter, authController.login);
router.post("/google", authLimiter, authController.googleSignIn);
router.post("/logout", authController.logout);
router.post("/sessions/sign-out-others", authLimiter, requireAuth, authController.signOutOtherSessions);
router.post("/verify-email", authLimiter, authController.verifyEmail);
router.post("/verify-email/resend", authLimiter, requireAuth, authController.resendVerification);
router.post("/forgot-password", authLimiter, authController.forgotPassword);
router.post("/reset-password", authLimiter, authController.resetPassword);

module.exports = router;
