-- Google sign-in (0.6.0): accounts created through Google have no password.
ALTER TABLE "users" ALTER COLUMN "password" DROP NOT NULL,
ADD COLUMN     "googleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");
