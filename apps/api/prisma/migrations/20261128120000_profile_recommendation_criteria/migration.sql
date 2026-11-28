-- E4-US3: add profile recommendation criteria (nationality, study level, max budget in TND, interests).
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "nationality" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "studyLevel" TEXT;
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "maxBudgetTnd" DECIMAL(12,2);
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
