-- AlterTable
ALTER TABLE "Organization" ADD COLUMN "defaultLocale" "ProgramLocale" NOT NULL DEFAULT 'fr';

-- CreateTable
CREATE TABLE "OrganizationTranslation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "locale" "ProgramLocale" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrganizationTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrganizationTranslation_organizationId_idx" ON "OrganizationTranslation"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "OrganizationTranslation_organizationId_locale_key" ON "OrganizationTranslation"("organizationId", "locale");

-- AddForeignKey
ALTER TABLE "OrganizationTranslation" ADD CONSTRAINT "OrganizationTranslation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill default-locale translations from existing organization showcase fields.
INSERT INTO "OrganizationTranslation" ("id", "organizationId", "locale", "name", "description", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text || o."id"), o."id", 'fr'::"ProgramLocale", o."name", o."description", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "OrganizationTranslation" t WHERE t."organizationId" = o."id" AND t."locale" = 'fr'::"ProgramLocale"
);
