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

function matchesSignature(format, buffer) {
  const { signature } = formats[format];
  return Boolean(buffer) && buffer.length >= signature.length && signature.every((byte, index) => buffer[index] === byte);
}

module.exports = { ALLOWED_FORMATS_LABEL, formatFromFilename, formats, isAcceptedUpload, matchesSignature };
