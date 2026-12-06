const multer = require("multer");
const { ALLOWED_FORMATS_LABEL, AVATAR_FORMATS_LABEL, AVATAR_MIME_TYPES, isAcceptedUpload } = require("../utils/fileFormats");

const storage = multer.memoryStorage();

function validateUploadFile(req, file, callback) {
  if (!isAcceptedUpload(file.originalname, file.mimetype)) {
    const error = new Error(`Invalid file type. Upload a ${ALLOWED_FORMATS_LABEL} file.`);
    error.statusCode = 400;
    return callback(error);
  }

  return callback(null, true);
}

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: validateUploadFile,
});

const avatarUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter(req, file, callback) {
    if (!AVATAR_MIME_TYPES.has(file.mimetype)) {
      const error = new Error(`Avatar must be a ${AVATAR_FORMATS_LABEL} image`);
      error.statusCode = 400;
      return callback(error);
    }

    return callback(null, true);
  },
});

const signupAvatarUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter(req, file, callback) {
    if (!AVATAR_MIME_TYPES.has(file.mimetype)) {
      console.warn("[signup] Ignoring avatar upload of an unsupported type", {
        mimetype: file.mimetype,
        originalname: file.originalname,
      });
      return callback(null, false);
    }

    return callback(null, true);
  },
});

module.exports = { upload, avatarUpload, signupAvatarUpload };
