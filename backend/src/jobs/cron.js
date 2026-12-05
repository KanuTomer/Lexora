const cron = require("node-cron");
const { runIfOverdue, runMaintenance } = require("./maintenance");

function logFailure(err) {
  console.error("Moderation maintenance failed:", err);
}

// On Render's free plan the process sleeps when idle, so the 03:00 schedule is often
// missed. The external scheduler (.github/workflows/maintenance.yml) wakes the service
// daily, and startup catches up when the last completed run is older than a day.
console.log("Moderation maintenance cron scheduled for 03:00 UTC daily");
cron.schedule("0 3 * * *", () => runMaintenance("schedule").catch(logFailure), { timezone: "UTC" });
runIfOverdue("startup catch-up").catch(logFailure);
