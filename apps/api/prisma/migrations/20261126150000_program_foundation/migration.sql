-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProgramAuditTransition" AS ENUM ('create', 'update', 'publish', 'archive');

-- CreateTable
CREATE TABLE "Program" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdByAccountId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "field" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "degree" TEXT NOT NULL,
    "eligibilityCriteria" TEXT NOT NULL,
    "tuitionFeeAmount" DECIMAL(12,2),
    "tuitionFeeCurrency" TEXT,
    "applicationDeadline" TIMESTAMP(3) NOT NULL,
    "status" "ProgramStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramAuditEvent" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "actorRef" TEXT NOT NULL,
    "actorKind" "AuditActorKind" NOT NULL,
    "transition" "ProgramAuditTransition" NOT NULL,
    "fromStatus" "ProgramStatus",
    "toStatus" "ProgramStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Program_organizationId_slug_key" ON "Program"("organizationId", "slug");

-- CreateIndex
CREATE INDEX "Program_organizationId_idx" ON "Program"("organizationId");

-- CreateIndex
CREATE INDEX "Program_status_idx" ON "Program"("status");

-- CreateIndex
CREATE INDEX "Program_applicationDeadline_idx" ON "Program"("applicationDeadline");

-- CreateIndex
CREATE INDEX "Program_organizationId_status_idx" ON "Program"("organizationId", "status");

-- CreateIndex
CREATE INDEX "ProgramAuditEvent_programId_idx" ON "ProgramAuditEvent"("programId");

-- CreateIndex
CREATE INDEX "ProgramAuditEvent_actorRef_idx" ON "ProgramAuditEvent"("actorRef");

-- AddForeignKey
ALTER TABLE "Program" ADD CONSTRAINT "Program_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Program" ADD CONSTRAINT "Program_createdByAccountId_fkey" FOREIGN KEY ("createdByAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
