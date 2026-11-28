import { Inject, Injectable } from '@nestjs/common';
import {
  Prisma,
  type AlternanceOfferAuditTransition,
  type AlternanceOfferStatus,
  type AuditActorKind,
  type AuditTransition,
  type OrganizationAuditTransition,
  type OrganizationMembershipAuditTransition,
  type OrganizationStatus,
  type ProgramAuditTransition,
  type ProgramStatus,
  type ScholarshipAuditTransition,
  type ScholarshipStatus,
  type VerificationState,
} from '@prisma/client';
import { exportAllowlisted } from '../privacy/export-allowlist.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { VerificationOrigin } from '../verification/verification-request.domain.js';

export const AUDIT_EXPORT_FIELDS: readonly string[] = [
  'id',
  'requestId',
  'correlationId',
  'actorRef',
  'actorKind',
  'transition',
  'fromState',
  'toState',
  'createdAt',
];

export interface RecordAuditInput {
  requestId: string;
  correlationId: string;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: AuditTransition;
  fromState: VerificationOrigin;
  toState: VerificationState;
}

export interface RecordOrganizationAuditInput {
  organizationId: string;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: OrganizationAuditTransition;
  fromStatus: OrganizationStatus | null;
  toStatus: OrganizationStatus;
}

export interface RecordProgramAuditInput {
  programId: string;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: ProgramAuditTransition;
  fromStatus: ProgramStatus | null;
  toStatus: ProgramStatus;
}

export interface RecordAlternanceOfferAuditInput {
  offerId: string;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: AlternanceOfferAuditTransition;
  fromStatus: AlternanceOfferStatus | null;
  toStatus: AlternanceOfferStatus;
}

export interface RecordScholarshipAuditInput {
  scholarshipId: string;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: ScholarshipAuditTransition;
  fromStatus: ScholarshipStatus | null;
  toStatus: ScholarshipStatus;
}

export interface RecordOrganizationMembershipAuditInput {
  organizationId: string;
  membershipId?: string | null;
  invitationId?: string | null;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: OrganizationMembershipAuditTransition;
  fromStatus?: string | null;
  toStatus?: string | null;
}

/**
 * Append-only transition history. Actor identity is held only in a separate
 * mapping row that can be erased without deleting or rewriting audit events.
 */
@Injectable()
export class AuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Creates or reuses a pseudonym inside the caller's transaction. */
  async actorRefFor(
    tx: Prisma.TransactionClient,
    accountId: string
  ): Promise<string> {
    // upsert is racy under concurrent transactions: both can miss the row and
    // attempt INSERT, producing P2002. createMany+skipDuplicates compiles to
    // INSERT ... ON CONFLICT DO NOTHING, which waits for a conflicting
    // uncommitted tuple and never aborts the surrounding transaction.
    await tx.auditActorMapping.createMany({
      data: [{ accountId }],
      skipDuplicates: true,
    });
    const mapping = await tx.auditActorMapping.findUniqueOrThrow({
      where: { accountId },
      select: { actorRef: true },
    });
    return mapping.actorRef;
  }

  async record(tx: Prisma.TransactionClient, input: RecordAuditInput) {
    return tx.verificationAuditEvent.create({
      data: {
        requestId: input.requestId,
        correlationId: input.correlationId,
        actorRef: input.actorRef,
        actorKind: input.actorKind,
        transition: input.transition,
        fromState: input.fromState,
        toState: input.toState,
      },
    });
  }

  async recordOrganization(
    tx: Prisma.TransactionClient,
    input: RecordOrganizationAuditInput
  ) {
    return tx.organizationAuditEvent.create({
      data: {
        organizationId: input.organizationId,
        actorRef: input.actorRef,
        actorKind: input.actorKind,
        transition: input.transition,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
      },
    });
  }

  async recordProgram(
    tx: Prisma.TransactionClient,
    input: RecordProgramAuditInput
  ) {
    return tx.programAuditEvent.create({
      data: {
        programId: input.programId,
        actorRef: input.actorRef,
        actorKind: input.actorKind,
        transition: input.transition,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
      },
    });
  }

  async recordAlternanceOffer(
    tx: Prisma.TransactionClient,
    input: RecordAlternanceOfferAuditInput
  ) {
    return tx.alternanceOfferAuditEvent.create({
      data: {
        offerId: input.offerId,
        actorRef: input.actorRef,
        actorKind: input.actorKind,
        transition: input.transition,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
      },
    });
  }

  async recordScholarship(
    tx: Prisma.TransactionClient,
    input: RecordScholarshipAuditInput
  ) {
    return tx.scholarshipAuditEvent.create({
      data: {
        scholarshipId: input.scholarshipId,
        actorRef: input.actorRef,
        actorKind: input.actorKind,
        transition: input.transition,
        fromStatus: input.fromStatus,
        toStatus: input.toStatus,
      },
    });
  }

  async recordOrganizationMembership(
    tx: Prisma.TransactionClient,
    input: RecordOrganizationMembershipAuditInput
  ) {
    return tx.organizationMembershipAuditEvent.create({
      data: {
        organizationId: input.organizationId,
        membershipId: input.membershipId ?? null,
        invitationId: input.invitationId ?? null,
        actorRef: input.actorRef,
        actorKind: input.actorKind,
        transition: input.transition,
        fromStatus: input.fromStatus ?? null,
        toStatus: input.toStatus ?? null,
      },
    });
  }

  /** Allowlisted view for later review or data-subject handling. */
  async exportForCorrelation(
    correlationId: string
  ): Promise<Record<string, unknown>[]> {
    const rows = await this.prisma.verificationAuditEvent.findMany({
      where: { correlationId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((row) => exportAllowlisted(row, AUDIT_EXPORT_FIELDS));
  }

  /** Erasure removes the link, not the pseudonymous append-only history. */
  async eraseActor(accountId: string): Promise<void> {
    await this.prisma.auditActorMapping.deleteMany({ where: { accountId } });
  }
}
