const { runIfOverdue } = require("../jobs/maintenance");

async function runMaintenance(req, res) {
  const result = await runIfOverdue("external scheduler");
  res.json({ data: result });
}

module.exports = { runMaintenance };
