// Upload formats Lexora accepts. Browsers report Office and ZIP files inconsistently
// (often as application/octet-stream), so the MIME type is only a first filter; the
// file's leading bytes decide.
const PDF = [0x25, 0x50, 0x44, 0x46]; // %PDF
const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];
const ZIP = [0x50, 0x4b, 0x03, 0x04]; // also DOCX and PPTX, which are ZIP containers

const OCTET = "application/octet-stream";

const formats = {
  pdf: { mimeTypes: ["application/pdf"], signature: PDF, storage: "image" },
  png: { mimeTypes: ["image/png"], signature: PNG, storage: "image" },
  jpg: { mimeTypes: ["image/jpeg"], signature: JPEG, storage: "image" },
  docx: {
    mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", OCTET],
    signature: ZIP,
    storage: "raw",
  },
  pptx: {
    mimeTypes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", OCTET],
    signature: ZIP,
    storage: "raw",
  },
  zip: { mimeTypes: ["application/zip", "application/x-zip-compressed", "application/x-zip", OCTET], signature: ZIP, storage: "raw" },
};

const extensionAliases = { jpeg: "jpg" };
const ALLOWED_FORMATS_LABEL = "PDF, PNG, JPG, DOCX, PPTX or ZIP";

function formatFromFilename(filename = "") {
  const match = /\.([A-Za-z0-9]+)$/.exec(filename);
  if (!match) return null;
  const extension = match[1].toLowerCase();
  const format = extensionAliases[extension] ?? extension;
  return formats[format] ? format : null;
}

// Cheap check used by multer before the body is buffered.
function isAcceptedUpload(filename, mimeType) {
  const format = formatFromFilename(filename);
  return Boolean(format && formats[format].mimeTypes.includes(mimeType));
}

// Avatars: PNG, JPEG or WebP only (no SVG, which can carry scripts), checked by content.
const AVATAR_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const AVATAR_FORMATS_LABEL = "PNG, JPG or WebP";

function startsWith(buffer, bytes, offset = 0) {
  return buffer.length >= offset + bytes.length && bytes.every((byte, index) => buffer[offset + index] === byte);
}

function isAcceptedAvatar(file) {
  const buffer = file?.buffer;
  if (!buffer || !AVATAR_MIME_TYPES.has(file.mimetype)) {
    return false;
  }
  const isWebp = startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) && startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8); // RIFF....WEBP
  return startsWith(buffer, PNG) || startsWith(buffer, JPEG) || isWebp;
}

function matchesSignature(format, buffer) {
  const { signature } = formats[format];
  return Boolean(buffer) && buffer.length >= signature.length && signature.every((byte, index) => buffer[index] === byte);
}

module.exports = {
  ALLOWED_FORMATS_LABEL,
  AVATAR_FORMATS_LABEL,
  AVATAR_MIME_TYPES,
  formatFromFilename,
  formats,
  isAcceptedAvatar,
  isAcceptedUpload,
  matchesSignature,
};
