const multer = require("multer");
const { ALLOWED_FORMATS_LABEL, isAcceptedUpload } = require("../utils/fileFormats");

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
    if (!file.mimetype.startsWith("image/")) {
      const error = new Error("Avatar must be an image");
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
    if (!file.mimetype.startsWith("image/")) {
      console.warn("[signup] Ignoring non-image avatar upload", {
        mimetype: file.mimetype,
        originalname: file.originalname,
      });
      return callback(null, false);
    }

    return callback(null, true);
  },
});

module.exports = { upload, avatarUpload, signupAvatarUpload };
