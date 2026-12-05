const router = require("express").Router();
const academicController = require("../controllers/academic.controller");

router.get("/colleges", academicController.listColleges);
router.get("/programs", academicController.listPrograms);

module.exports = router;
