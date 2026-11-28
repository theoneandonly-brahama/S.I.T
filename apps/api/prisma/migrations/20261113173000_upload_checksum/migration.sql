-- Store the SHA-256 checksum of stored file bytes so document intake
-- can compare duplicates across verification requests (Release 2) and
-- Release 1 can serve verified bytes without re-reading the file.
ALTER TABLE "Upload" ADD COLUMN IF NOT EXISTS "checksum" TEXT;
