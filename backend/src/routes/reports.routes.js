const router = require("express").Router();
const reportController = require("../controllers/report.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.post("/", requireAuth, reportController.createReport);

module.exports = router;
