-- CreateEnum
CREATE TYPE "OrganizationAuditTransition" AS ENUM ('create', 'update', 'publish', 'archive');

-- CreateTable
CREATE TABLE "OrganizationAuditEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "actorRef" TEXT NOT NULL,
    "actorKind" "AuditActorKind" NOT NULL,
    "transition" "OrganizationAuditTransition" NOT NULL,
    "fromStatus" "OrganizationStatus",
    "toStatus" "OrganizationStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrganizationAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrganizationAuditEvent_organizationId_idx" ON "OrganizationAuditEvent"("organizationId");

-- CreateIndex
CREATE INDEX "OrganizationAuditEvent_actorRef_idx" ON "OrganizationAuditEvent"("actorRef");
