-- CreateEnum
CREATE TYPE "VerificationState" AS ENUM ('pending', 'approved', 'rejected', 'exhausted');

-- CreateTable
CREATE TABLE "VerificationRequest" (
    "id" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "state" "VerificationState" NOT NULL DEFAULT 'pending',
    "attemptCount" INTEGER NOT NULL DEFAULT 1,
    "identityUploadId" TEXT NOT NULL,
    "diplomaUploadId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "verification_request_attempt_bound" CHECK ("attemptCount" >= 1 AND "attemptCount" <= 3)
);

-- CreateIndex
CREATE UNIQUE INDEX "VerificationRequest_correlationId_key" ON "VerificationRequest"("correlationId");

-- CreateIndex
CREATE INDEX "VerificationRequest_studentId_state_idx" ON "VerificationRequest"("studentId", "state");

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_identityUploadId_fkey" FOREIGN KEY ("identityUploadId") REFERENCES "Upload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_diplomaUploadId_fkey" FOREIGN KEY ("diplomaUploadId") REFERENCES "Upload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
