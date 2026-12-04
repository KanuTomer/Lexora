const fileService = require("./file.service");
const reportRepository = require("../repositories/report.repository");
const auditService = require("./audit.service");
const { createHttpError } = require("../utils/http");

const allowedReasons = new Set(["Spam", "Wrong subject", "Duplicate", "Inappropriate"]);

async function createReport({ fileId, reason, user }) {
  const userId = user?.id;
  if (!fileId || !reason) {
    throw createHttpError("fileId and reason are required", 400);
  }

  if (!allowedReasons.has(reason)) {
    throw createHttpError("Invalid report reason", 400, {
      allowedReasons: Array.from(allowedReasons),
    });
  }

  await fileService.getPublicFile(fileId, user);

  const existingReport = await reportRepository.findByFileAndUser(fileId, userId);
  if (existingReport) {
    throw createHttpError("You have already reported this file", 400);
  }

  try {
    const report = await reportRepository.createWithIncrement({ fileId, userId, reason });
    await auditService.logAction({
      action: "report.created",
      actorId: userId,
      targetId: fileId,
      metadata: { reason },
    });
    return report;
  } catch (error) {
    if (error.code === "P2002") {
      throw createHttpError("You have already reported this file", 400);
    }

    throw error;
  }
}

module.exports = { createReport };
