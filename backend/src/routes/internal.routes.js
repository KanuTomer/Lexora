const router = require("express").Router();
const internalController = require("../controllers/internal.controller");
const { requireMaintenanceToken } = require("../middleware/maintenanceAuth");

router.post("/maintenance", requireMaintenanceToken, internalController.runMaintenance);

module.exports = router;
