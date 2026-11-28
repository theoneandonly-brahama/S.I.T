-- CreateEnum
CREATE TYPE "AuditActorKind" AS ENUM ('STUDENT', 'REVIEWER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AuditTransition" AS ENUM ('submit', 'approve', 'reject');

-- CreateTable
CREATE TABLE "AuditActorMapping" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "actorRef" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditActorMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationAuditEvent" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "actorRef" TEXT NOT NULL,
    "actorKind" "AuditActorKind" NOT NULL,
    "transition" "AuditTransition" NOT NULL,
    "fromState" TEXT,
    "toState" "VerificationState" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuditActorMapping_accountId_key" ON "AuditActorMapping"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "AuditActorMapping_actorRef_key" ON "AuditActorMapping"("actorRef");

-- CreateIndex
CREATE INDEX "VerificationAuditEvent_requestId_idx" ON "VerificationAuditEvent"("requestId");

-- CreateIndex
CREATE INDEX "VerificationAuditEvent_correlationId_idx" ON "VerificationAuditEvent"("correlationId");

-- CreateIndex
CREATE INDEX "VerificationAuditEvent_actorRef_idx" ON "VerificationAuditEvent"("actorRef");

-- AddForeignKey
ALTER TABLE "AuditActorMapping" ADD CONSTRAINT "AuditActorMapping_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Audit history is append-only. Erasure removes the mapping row, never the
-- pseudonymous event rows. Row and statement triggers cover UPDATE/DELETE and
-- TRUNCATE; INSERT remains the only permitted mutation.
CREATE OR REPLACE FUNCTION audit_append_only_guard() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Audit rows are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "VerificationAuditEvent_append_only_row"
BEFORE UPDATE OR DELETE ON "VerificationAuditEvent"
FOR EACH ROW EXECUTE FUNCTION audit_append_only_guard();

CREATE TRIGGER "VerificationAuditEvent_append_only_statement"
BEFORE TRUNCATE ON "VerificationAuditEvent"
FOR EACH STATEMENT EXECUTE FUNCTION audit_append_only_guard();
