const cron = require("node-cron");
const { getLastMaintenanceRun, runModerationMaintenance } = require("../services/automation.service");

const MIN_HOURS_BETWEEN_RUNS = 23;

async function runMaintenance(trigger) {
  try {
    console.log(`Running moderation maintenance (${trigger})...`);
    const summary = await runModerationMaintenance();
    console.log("Moderation maintenance finished", summary);
  } catch (err) {
    console.error("Moderation maintenance failed:", err);
  }
}

// On Render's free plan the process sleeps when idle, so the 03:00 schedule is often
// missed. Catch up on startup when the last completed run is older than a day.
async function runIfOverdue() {
  try {
    const lastRun = await getLastMaintenanceRun();
    const hoursSince = lastRun ? (Date.now() - lastRun.getTime()) / 36e5 : Infinity;
    if (hoursSince >= MIN_HOURS_BETWEEN_RUNS) {
      await runMaintenance("startup catch-up");
    }
  } catch (err) {
    console.error("Could not check last maintenance run:", err);
  }
}

console.log("Moderation maintenance cron scheduled for 03:00 UTC daily");
cron.schedule("0 3 * * *", () => runMaintenance("schedule"), { timezone: "UTC" });
runIfOverdue();
