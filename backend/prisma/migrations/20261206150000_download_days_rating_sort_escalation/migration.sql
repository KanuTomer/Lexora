-- AlterTable
ALTER TABLE "files" ADD COLUMN     "escalatedAt" TIMESTAMP(3),
ADD COLUMN     "ratingAverage" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Backfill the average from the running totals.
UPDATE "files" SET "ratingAverage" = "ratingTotal"::DOUBLE PRECISION / "ratingCount" WHERE "ratingCount" > 0;

-- CreateTable
CREATE TABLE "file_downloads" (
    "fileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_downloads_pkey" PRIMARY KEY ("fileId","userId","day")
);

-- CreateIndex
CREATE INDEX "file_downloads_day_idx" ON "file_downloads"("day");

-- AddForeignKey
ALTER TABLE "file_downloads" ADD CONSTRAINT "file_downloads_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file_downloads" ADD CONSTRAINT "file_downloads_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
