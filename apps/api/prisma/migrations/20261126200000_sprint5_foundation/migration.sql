-- Sprint 5 foundation: organization type, alternance offers, scholarships, favorites.

DO $$ BEGIN
  CREATE TYPE "OrganizationType" AS ENUM ('UNIVERSITY', 'ALTERNANCE_COMPANY', 'OTHER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "organizationType" "OrganizationType" NOT NULL DEFAULT 'UNIVERSITY';

DO $$ BEGIN CREATE TYPE "AlternanceOfferStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "AlternanceContractType" AS ENUM ('APPRENTICESHIP', 'INTERNSHIP', 'PROFESSIONAL_CONTRACT', 'OTHER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ScholarshipStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "FavoriteTargetType" AS ENUM ('PROGRAM', 'ORGANIZATION', 'ALTERNANCE_OFFER', 'SCHOLARSHIP'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "AlternanceOfferAuditTransition" AS ENUM ('create', 'update', 'publish', 'archive'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ScholarshipAuditTransition" AS ENUM ('create', 'update', 'publish', 'archive'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "AlternanceOffer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "contractType" "AlternanceContractType" NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "location" TEXT,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "AlternanceOfferStatus" NOT NULL DEFAULT 'DRAFT',
    "defaultLocale" "ProgramLocale" NOT NULL DEFAULT 'fr',
    "createdByAccountId" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AlternanceOffer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AlternanceOfferTranslation" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "locale" "ProgramLocale" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AlternanceOfferTranslation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AlternanceOfferAuditEvent" (
    "id" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "actorRef" TEXT NOT NULL,
    "actorKind" "AuditActorKind" NOT NULL,
    "transition" "AlternanceOfferAuditTransition" NOT NULL,
    "fromStatus" "AlternanceOfferStatus",
    "toStatus" "AlternanceOfferStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AlternanceOfferAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Scholarship" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "eligibilityCriteria" TEXT NOT NULL,
    "amount" TEXT,
    "coverage" TEXT,
    "currency" TEXT,
    "openingDate" TIMESTAMP(3),
    "closingDate" TIMESTAMP(3),
    "isExternal" BOOLEAN NOT NULL DEFAULT false,
    "externalUrl" TEXT,
    "status" "ScholarshipStatus" NOT NULL DEFAULT 'DRAFT',
    "defaultLocale" "ProgramLocale" NOT NULL DEFAULT 'fr',
    "createdByAccountId" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Scholarship_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ScholarshipTranslation" (
    "id" TEXT NOT NULL,
    "scholarshipId" TEXT NOT NULL,
    "locale" "ProgramLocale" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "eligibilityCriteria" TEXT NOT NULL,
    "amount" TEXT,
    "coverage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ScholarshipTranslation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ScholarshipAuditEvent" (
    "id" TEXT NOT NULL,
    "scholarshipId" TEXT NOT NULL,
    "actorRef" TEXT NOT NULL,
    "actorKind" "AuditActorKind" NOT NULL,
    "transition" "ScholarshipAuditTransition" NOT NULL,
    "fromStatus" "ScholarshipStatus",
    "toStatus" "ScholarshipStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScholarshipAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Favorite" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "targetType" "FavoriteTargetType" NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AlternanceOffer_organizationId_slug_key" ON "AlternanceOffer"("organizationId", "slug");
CREATE INDEX IF NOT EXISTS "AlternanceOffer_organizationId_status_idx" ON "AlternanceOffer"("organizationId", "status");
CREATE INDEX IF NOT EXISTS "AlternanceOffer_status_publishedAt_idx" ON "AlternanceOffer"("status", "publishedAt");
CREATE INDEX IF NOT EXISTS "AlternanceOffer_startDate_idx" ON "AlternanceOffer"("startDate");
CREATE UNIQUE INDEX IF NOT EXISTS "AlternanceOfferTranslation_offerId_locale_key" ON "AlternanceOfferTranslation"("offerId", "locale");
CREATE INDEX IF NOT EXISTS "AlternanceOfferTranslation_offerId_idx" ON "AlternanceOfferTranslation"("offerId");
CREATE INDEX IF NOT EXISTS "AlternanceOfferAuditEvent_offerId_idx" ON "AlternanceOfferAuditEvent"("offerId");
CREATE INDEX IF NOT EXISTS "AlternanceOfferAuditEvent_actorRef_idx" ON "AlternanceOfferAuditEvent"("actorRef");

CREATE UNIQUE INDEX IF NOT EXISTS "Scholarship_slug_key" ON "Scholarship"("slug");
CREATE INDEX IF NOT EXISTS "Scholarship_status_publishedAt_idx" ON "Scholarship"("status", "publishedAt");
CREATE INDEX IF NOT EXISTS "Scholarship_closingDate_idx" ON "Scholarship"("closingDate");
CREATE INDEX IF NOT EXISTS "Scholarship_organizationId_idx" ON "Scholarship"("organizationId");
CREATE UNIQUE INDEX IF NOT EXISTS "ScholarshipTranslation_scholarshipId_locale_key" ON "ScholarshipTranslation"("scholarshipId", "locale");
CREATE INDEX IF NOT EXISTS "ScholarshipTranslation_scholarshipId_idx" ON "ScholarshipTranslation"("scholarshipId");
CREATE INDEX IF NOT EXISTS "ScholarshipAuditEvent_scholarshipId_idx" ON "ScholarshipAuditEvent"("scholarshipId");
CREATE INDEX IF NOT EXISTS "ScholarshipAuditEvent_actorRef_idx" ON "ScholarshipAuditEvent"("actorRef");

CREATE UNIQUE INDEX IF NOT EXISTS "Favorite_accountId_targetType_targetId_key" ON "Favorite"("accountId", "targetType", "targetId");
CREATE INDEX IF NOT EXISTS "Favorite_accountId_updatedAt_idx" ON "Favorite"("accountId", "updatedAt");
CREATE INDEX IF NOT EXISTS "Favorite_accountId_deletedAt_idx" ON "Favorite"("accountId", "deletedAt");
CREATE INDEX IF NOT EXISTS "Favorite_targetType_targetId_idx" ON "Favorite"("targetType", "targetId");

DO $$ BEGIN
  ALTER TABLE "AlternanceOffer" ADD CONSTRAINT "AlternanceOffer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AlternanceOffer" ADD CONSTRAINT "AlternanceOffer_createdByAccountId_fkey" FOREIGN KEY ("createdByAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "AlternanceOfferTranslation" ADD CONSTRAINT "AlternanceOfferTranslation_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "AlternanceOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Scholarship" ADD CONSTRAINT "Scholarship_createdByAccountId_fkey" FOREIGN KEY ("createdByAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ScholarshipTranslation" ADD CONSTRAINT "ScholarshipTranslation_scholarshipId_fkey" FOREIGN KEY ("scholarshipId") REFERENCES "Scholarship"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Search indexes (E4-US1) - additive
CREATE INDEX IF NOT EXISTS "Program_status_publishedAt_id_idx" ON "Program"("status", "publishedAt", "id");
CREATE INDEX IF NOT EXISTS "Program_teachingLanguage_idx" ON "Program"("teachingLanguage");
CREATE INDEX IF NOT EXISTS "Organization_location_idx" ON "Organization"("location");
