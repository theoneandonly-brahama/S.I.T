-- One verification request per student. Without this constraint a rejected or
-- exhausted student could call create again and restart at attempt 1.
ALTER TABLE "VerificationRequest"
ADD CONSTRAINT "VerificationRequest_studentId_key" UNIQUE ("studentId");
