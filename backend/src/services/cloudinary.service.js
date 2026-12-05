const crypto = require("crypto");
const { formats } = require("../utils/fileFormats");
const cloudinary = require("../config/cloudinary");

// Images and PDFs go up as "image" (Cloudinary can render PDF pages); Office and ZIP
// files go up as "raw" with the extension in the public id, so downloads keep it.
function uploadBuffer(buffer, folder, { format } = {}) {
  const isRaw = format && formats[format]?.storage === "raw";
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: isRaw ? "raw" : "auto",
        ...(isRaw ? { public_id: `${crypto.randomBytes(10).toString("hex")}.${format}` } : {}),
        type: "upload", // 🔥 ensures public delivery
        access_mode: "public", // 🔥 makes it accessible
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      },
    ).end(buffer);
  });
}

async function destroyAsset(publicId) {
  if (!publicId) {
    return;
  }

  const resourceTypes = ["image", "raw", "video"];

  for (const resourceType of resourceTypes) {
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        invalidate: true,
        resource_type: resourceType,
      });

      // "not found" for one resource type says nothing about the others; keep looking.
      if (result?.result === "ok") {
        return result;
      }
    } catch (error) {
      if (resourceType === resourceTypes[resourceTypes.length - 1]) {
        throw error;
      }
    }
  }

  return null;
}

module.exports = { uploadBuffer, destroyAsset };
