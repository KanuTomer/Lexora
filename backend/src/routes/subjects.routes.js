const router = require("express").Router();
const subjectController = require("../controllers/subject.controller");
const { requireAuth } = require("../middleware/authMiddleware");

router.use(requireAuth);
router.get("/", subjectController.listSubjects);
router.get("/:subjectId", subjectController.getSubject);

module.exports = router;
