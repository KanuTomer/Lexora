const userRepository = require("../repositories/user.repository");
const { destroyAsset, uploadBuffer } = require("./cloudinary.service");
const { validateUsername } = require("../utils/username");
const { createHttpError } = require("../utils/http");
const { AVATAR_FORMATS_LABEL, isAcceptedAvatar } = require("../utils/fileFormats");

async function listUsers() {
  return userRepository.findMany();
}

async function getUser(id) {
  const user = await userRepository.findById(id, { includeEmail: false });
  if (!user) {
    throw createHttpError("User not found", 404);
  }

  return {
    ...user,
    stats: await userRepository.getStats(id),
  };
}

async function getCurrentUser(id) {
  const user = await userRepository.findById(id, { includeEmail: true });
  if (!user) {
    throw createHttpError("User not found", 404);
  }

  return {
    ...user,
    stats: await userRepository.getStats(id),
  };
}

async function updateCurrentUser(id, payload) {
  const data = {};
  const existingUser = await userRepository.findById(id, { includeEmail: true });
  if (!existingUser) {
    throw createHttpError("User not found", 404);
  }

  if (Object.prototype.hasOwnProperty.call(payload, "username")) {
    const usernameValidation = validateUsername(payload.username);
    if (usernameValidation.message) {
      throw createHttpError(usernameValidation.message, 400);
    }
    const username = usernameValidation.username;
    const existing = await userRepository.findByUsername(username);
    if (existing && existing.id !== id) {
      throw createHttpError("Username already taken", 400);
    }
    data.username = username;
  }

  if (Object.prototype.hasOwnProperty.call(payload, "email")) {
    if (!payload.email?.trim()) {
      throw createHttpError("Email is required", 400);
    }
    const email = payload.email.trim().toLowerCase();
    const existing = await userRepository.findByEmail(email);
    if (existing && existing.id !== id) {
      throw createHttpError("Email is already registered", 400);
    }
    data.email = email;
  }

  if (Object.prototype.hasOwnProperty.call(payload, "name")) {
    data.name = payload.name?.trim() || null;
  }

  if (Object.prototype.hasOwnProperty.call(payload, "collegeId")) {
    data.collegeId = payload.collegeId || null;
  }

  if (Object.prototype.hasOwnProperty.call(payload, "programId")) {
    data.programId = payload.programId || null;
  }

  if (data.programId) {
    let nextCollegeId = Object.prototype.hasOwnProperty.call(data, "collegeId") ? data.collegeId : undefined;
    if (!nextCollegeId) {
      nextCollegeId = existingUser?.collegeId;
    }
    const program = await userRepository.findProgramById(data.programId);
    if (!program) {
      throw createHttpError("Program not found", 404);
    }

    if (!program.courseId) {
      throw createHttpError("Program is not linked to a course", 400);
    }

    if (nextCollegeId && program.collegeId !== nextCollegeId) {
      throw createHttpError("Program not found for selected college", 400);
    }
  }

  if (Object.keys(data).length === 0) {
    throw createHttpError("No profile fields provided", 400);
  }

  const collegeChanged = Object.prototype.hasOwnProperty.call(data, "collegeId") && data.collegeId !== existingUser.collegeId;
  const programChanged = Object.prototype.hasOwnProperty.call(data, "programId") && data.programId !== existingUser.programId;
  if ((collegeChanged || programChanged) && existingUser.role === "user") {
    data.uploadPrivilege = "restricted";
  }

  let user;
  try {
    user = await userRepository.update(id, data);
  } catch (error) {
    if (error.code === "P2002") {
      throw createHttpError("Username or email already exists", 400);
    }
    throw error;
  }
  return {
    ...user,
    stats: await userRepository.getStats(id),
  };
}

async function updateCurrentUserDetails(id, payload) {
  if (!payload.name?.trim() || !payload.collegeId || !payload.programId) {
    throw createHttpError("Name, college, and program are required", 400);
  }

  return updateCurrentUser(id, {
    name: payload.name,
    collegeId: payload.collegeId,
    programId: payload.programId,
  });
}

async function updateAvatar(id, file) {
  const existingUser = await userRepository.findById(id, { includeEmail: true });
  if (!existingUser) {
    throw createHttpError("User not found", 404);
  }

  if (!file || !file.buffer) {
    throw createHttpError("Avatar image is required", 400);
  }
  if (!isAcceptedAvatar(file)) {
    throw createHttpError(`Avatar must be a ${AVATAR_FORMATS_LABEL} image`, 400);
  }

  let uploadResult;
  try {
    uploadResult = await uploadBuffer(file.buffer, "lexora/avatars");
    console.log("Cloudinary avatar upload succeeded", {
      userId: id,
      publicId: uploadResult.public_id,
    });
    if (existingUser.avatarPublicId) {
      await destroyAsset(existingUser.avatarPublicId);
    }
  } catch (cloudinaryError) {
    console.error("Avatar upload failed", cloudinaryError);
    throw createHttpError("Could not upload avatar", 502);
  }

  const user = await userRepository.update(id, {
    avatarUrl: uploadResult.secure_url,
    avatarPublicId: uploadResult.public_id,
  });
  return {
    ...user,
    stats: await userRepository.getStats(id),
  };
}

module.exports = { listUsers, getUser, getCurrentUser, updateCurrentUser, updateCurrentUserDetails, updateAvatar };
