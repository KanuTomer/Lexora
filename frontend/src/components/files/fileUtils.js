export const reportReasons = ["Spam", "Wrong subject", "Duplicate", "Inappropriate"];

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) {
    return null;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(value) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

const cloudinaryImagePattern = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

// Cloudinary renders the first page of a PDF (or a resized image) on the fly. Files
// stored as "raw" cannot be transformed and get an icon instead (returns null).
export function getThumbnailUrl(fileUrl, { width = 120, height = 160 } = {}) {
  const match = fileUrl?.match(cloudinaryImagePattern);
  if (!match) {
    return null;
  }

  const [, base, rest] = match;
  const isPdf = /\.pdf$/i.test(rest);
  const transform = `${isPdf ? "pg_1," : ""}w_${width},h_${height},c_fill,g_north,q_auto`;
  return `${base}${transform}/${isPdf ? rest.replace(/\.pdf$/i, ".jpg") : rest}`;
}

export function getPreviewKind(fileUrl) {
  if (!fileUrl || fileUrl.includes("/raw/upload/")) {
    return "none";
  }
  return /\.(png|jpe?g|webp|gif)$/i.test(fileUrl) ? "image" : "pdf";
}

// The stored format ("pdf", "docx", ...), falling back to the URL for older rows.
export function getFileFormat(file) {
  if (file?.format) return file.format;
  const match = file?.fileUrl?.match(/\.([a-z0-9]+)(?:\?|$)/i);
  return match ? match[1].toLowerCase().replace("jpeg", "jpg") : null;
}

export function formatRating(file) {
  return file?.ratingCount ? (file.ratingTotal / file.ratingCount).toFixed(1) : null;
}

export const uploadAccept =
  ".pdf,.png,.jpg,.jpeg,.docx,.pptx,.zip,application/pdf,image/png,image/jpeg," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.openxmlformats-officedocument.presentationml.presentation,application/zip";
