-- CreateEnum
CREATE TYPE "ProgramLocale" AS ENUM ('fr', 'en', 'ar');

-- AlterTable
ALTER TABLE "Program"
  ADD COLUMN "teachingLanguage" TEXT NOT NULL DEFAULT 'Unspecified',
  ADD COLUMN "defaultLocale" "ProgramLocale" NOT NULL DEFAULT 'fr';

-- CreateTable
CREATE TABLE "ProgramTranslation" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "locale" "ProgramLocale" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "field" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "eligibilityCriteria" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProgramTranslation_programId_locale_key" ON "ProgramTranslation"("programId", "locale");

-- CreateIndex
CREATE INDEX "ProgramTranslation_programId_idx" ON "ProgramTranslation"("programId");

-- AddForeignKey
ALTER TABLE "ProgramTranslation" ADD CONSTRAINT "ProgramTranslation_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill default-locale translations from canonical Program fields.
INSERT INTO "ProgramTranslation" (
  "id", "programId", "locale", "title", "description", "field", "level", "degree", "eligibilityCriteria", "createdAt", "updatedAt"
)
SELECT
  md5(random()::text || clock_timestamp()::text || p."id"::text),
  p."id",
  'fr'::"ProgramLocale",
  p."title",
  p."description",
  p."field",
  p."level",
  p."degree",
  p."eligibilityCriteria",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Program" p
ON CONFLICT ("programId", "locale") DO NOTHING;
