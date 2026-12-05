const { getLastMaintenanceRun, runModerationMaintenance } = require("../services/automation.service");

const MIN_HOURS_BETWEEN_RUNS = 23;
let inFlight = null;

// One run at a time per process: the startup catch-up, the in-process cron and the
// external scheduler's request can all fire together when Render wakes the instance.
function runMaintenance(trigger) {
  if (!inFlight) {
    console.log(`Running moderation maintenance (${trigger})...`);
    inFlight = runModerationMaintenance()
      .then((summary) => {
        console.log("Moderation maintenance finished", summary);
        return summary;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

// Runs maintenance only when the last completed run is older than a day.
async function runIfOverdue(trigger) {
  if (inFlight) {
    return { ran: true, summary: await inFlight };
  }

  const lastRun = await getLastMaintenanceRun();
  const hoursSince = lastRun ? (Date.now() - lastRun.getTime()) / 36e5 : Infinity;
  if (hoursSince < MIN_HOURS_BETWEEN_RUNS) {
    return { ran: false, lastRun };
  }

  return { ran: true, summary: await runMaintenance(trigger) };
}

module.exports = { runIfOverdue, runMaintenance };
