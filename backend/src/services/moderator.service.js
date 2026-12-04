const userRepository = require("../repositories/user.repository");
const { createHttpError } = require("../utils/http");

async function listCourseModerators(user) {
  if (!user?.id) {
    throw createHttpError("Authentication required", 401);
  }

  if (!user.collegeId || !user.programId) {
    throw createHttpError("Complete your college and program details before viewing moderators", 403);
  }

  return userRepository.findScopedModerators({
    collegeId: user.collegeId,
    programId: user.programId,
  });
}

module.exports = { listCourseModerators };
