-- CreateEnum
CREATE TYPE "VerificationRejectionCategory" AS ENUM ('DOCUMENT_QUALITY', 'DOCUMENT_MISMATCH', 'EVIDENCE_INCOMPLETE', 'ELIGIBILITY_NOT_MET', 'SUSPECTED_DUPLICATE', 'OTHER');

-- CreateEnum
CREATE TYPE "VerificationNotificationType" AS ENUM ('APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "VerificationRequest"
ADD COLUMN    "rejectionCategory" "VerificationRejectionCategory",
ADD COLUMN    "rejectionDetail" VARCHAR(1000);

-- A rejection must carry both parts; every other state must carry neither.
-- Prisma 7 has no @@check, so this rule lives in the migration SQL.
ALTER TABLE "VerificationRequest"
ADD CONSTRAINT "verification_request_reason_present_when_rejected" CHECK (
    ("state" <> 'rejected' AND "rejectionCategory" IS NULL AND "rejectionDetail" IS NULL)
    OR
    ("state" = 'rejected' AND "rejectionCategory" IS NOT NULL AND "rejectionDetail" IS NOT NULL AND btrim("rejectionDetail") <> '')
);

-- CreateTable
CREATE TABLE "VerificationNotification" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "type" "VerificationNotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationNotification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VerificationNotification_requestId_key" ON "VerificationNotification"("requestId");

-- CreateIndex
CREATE INDEX "VerificationNotification_accountId_createdAt_idx" ON "VerificationNotification"("accountId", "createdAt");

-- AddForeignKey
ALTER TABLE "VerificationNotification" ADD CONSTRAINT "VerificationNotification_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "VerificationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationNotification" ADD CONSTRAINT "VerificationNotification_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
