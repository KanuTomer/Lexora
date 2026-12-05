-- Convert free-text columns to enums in place (USING casts keep the data; a plain
-- Prisma-generated migration would drop and re-add the columns).
CREATE TYPE "Role" AS ENUM ('user', 'moderator', 'admin');
CREATE TYPE "UploadPrivilege" AS ENUM ('restricted', 'trusted');
CREATE TYPE "FileStatus" AS ENUM ('pending', 'approved', 'rejected');

ALTER TABLE "users"
  ALTER COLUMN "role" DROP DEFAULT,
  ALTER COLUMN "role" TYPE "Role" USING "role"::"Role",
  ALTER COLUMN "role" SET DEFAULT 'user',
  ALTER COLUMN "uploadPrivilege" DROP DEFAULT,
  ALTER COLUMN "uploadPrivilege" TYPE "UploadPrivilege" USING "uploadPrivilege"::"UploadPrivilege",
  ALTER COLUMN "uploadPrivilege" SET DEFAULT 'restricted';

ALTER TABLE "files"
  ALTER COLUMN "status" DROP DEFAULT,
  ALTER COLUMN "status" TYPE "FileStatus" USING "status"::"FileStatus",
  ALTER COLUMN "status" SET DEFAULT 'pending';
