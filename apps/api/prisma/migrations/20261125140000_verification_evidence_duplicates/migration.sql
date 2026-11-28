-- AlterEnum
ALTER TYPE "UploadPurpose" ADD VALUE IF NOT EXISTS 'VERIFICATION_IDENTITY';
ALTER TYPE "UploadPurpose" ADD VALUE IF NOT EXISTS 'VERIFICATION_DIPLOMA';

-- CreateEnum
CREATE TYPE "VerificationEvidenceSlot" AS ENUM ('IDENTITY', 'DIPLOMA');

-- CreateEnum
CREATE TYPE "DuplicateSeverity" AS ENUM ('WARNING');

-- CreateTable
CREATE TABLE "VerificationEvidence" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "slot" "VerificationEvidenceSlot" NOT NULL,
    "uploadId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationDuplicateFlag" (
    "id" TEXT NOT NULL,
    "evidenceId" TEXT NOT NULL,
    "slot" "VerificationEvidenceSlot" NOT NULL,
    "severity" "DuplicateSeverity" NOT NULL DEFAULT 'WARNING',
    "matchedUploadId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationDuplicateFlag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VerificationEvidence_requestId_attemptNumber_slot_key" ON "VerificationEvidence"("requestId", "attemptNumber", "slot");

-- CreateIndex
CREATE INDEX "VerificationEvidence_uploadId_idx" ON "VerificationEvidence"("uploadId");

-- CreateIndex
CREATE INDEX "VerificationEvidence_slot_idx" ON "VerificationEvidence"("slot");

-- CreateIndex
CREATE INDEX "VerificationDuplicateFlag_matchedUploadId_idx" ON "VerificationDuplicateFlag"("matchedUploadId");

-- CreateIndex
CREATE INDEX "VerificationDuplicateFlag_slot_severity_idx" ON "VerificationDuplicateFlag"("slot", "severity");

-- AddForeignKey
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "VerificationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationEvidence" ADD CONSTRAINT "VerificationEvidence_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "Upload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationDuplicateFlag" ADD CONSTRAINT "VerificationDuplicateFlag_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "VerificationEvidence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
