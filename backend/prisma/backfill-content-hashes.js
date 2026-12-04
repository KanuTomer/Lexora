// Backfills contentHash/assetId for files uploaded before deduplication existed, so
// they can be matched as duplicates and share FileAsset rows like newer uploads.
//
// Usage (from backend/):
//   node prisma/backfill-content-hashes.js           dry run: reports what would change
//   node prisma/backfill-content-hashes.js --apply   writes the changes
//
// When a legacy file's content matches an existing asset, the file is pointed at that
// asset and its own now-redundant Cloudinary copy is destroyed (in --apply mode only).
require("dotenv").config();
const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");
const { destroyAsset } = require("../src/services/cloudinary.service");

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

async function fetchHash(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    contentHash: crypto.createHash("sha256").update(buffer).digest("hex"),
    mimeType: response.headers.get("content-type")?.split(";")[0] ?? null,
    size: buffer.length,
  };
}

async function main() {
  const files = await prisma.file.findMany({
    where: { contentHash: null },
    select: { id: true, title: true, fileUrl: true, publicId: true, size: true },
    orderBy: { createdAt: "asc" },
  });
  console.log(`${apply ? "APPLY" : "DRY RUN"}: ${files.length} file(s) without a content hash`);

  // Assets created earlier in this run, so duplicates among legacy files are linked too.
  const assetsByHash = new Map();
  const summary = { linkedToExisting: 0, newAssets: 0, failed: 0, redundantCopiesDestroyed: 0 };

  for (const file of files) {
    let hashed;
    try {
      hashed = await fetchHash(file.fileUrl);
    } catch (error) {
      summary.failed += 1;
      console.error(`  ! ${file.id} "${file.title}": could not download (${error.message})`);
      continue;
    }

    const existing =
      assetsByHash.get(hashed.contentHash) ??
      (await prisma.fileAsset.findUnique({ where: { contentHash: hashed.contentHash } }));

    if (existing) {
      summary.linkedToExisting += 1;
      const redundantPublicId = file.publicId && file.publicId !== existing.publicId ? file.publicId : null;
      console.log(
        `  = ${file.id} "${file.title}" duplicates asset ${existing.id}` +
          (redundantPublicId ? `; redundant Cloudinary copy ${redundantPublicId} would be destroyed` : ""),
      );
      if (!apply) continue;

      await prisma.file.update({
        where: { id: file.id },
        data: {
          contentHash: hashed.contentHash,
          assetId: existing.id,
          fileUrl: existing.fileUrl,
          publicId: existing.publicId,
        },
      });
      if (redundantPublicId) {
        const stillUsed = await prisma.file.count({ where: { publicId: redundantPublicId } });
        if (stillUsed === 0) {
          await destroyAsset(redundantPublicId);
          summary.redundantCopiesDestroyed += 1;
        }
      }
      continue;
    }

    summary.newAssets += 1;
    console.log(`  + ${file.id} "${file.title}" gets a new asset (${hashed.contentHash.slice(0, 12)}…)`);
    const assetData = {
      contentHash: hashed.contentHash,
      fileUrl: file.fileUrl,
      publicId: file.publicId,
      size: file.size ?? hashed.size,
      mimeType: hashed.mimeType,
    };
    if (!apply) {
      assetsByHash.set(hashed.contentHash, { id: "(new)", ...assetData });
      continue;
    }

    const asset = await prisma.$transaction(async (tx) => {
      const created = await tx.fileAsset.create({ data: assetData });
      await tx.file.update({
        where: { id: file.id },
        data: { contentHash: hashed.contentHash, assetId: created.id },
      });
      return created;
    });
    assetsByHash.set(hashed.contentHash, asset);
  }

  console.log("Summary:", summary);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
