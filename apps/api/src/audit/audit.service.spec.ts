import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AUDIT_EXPORT_FIELDS, AuditService } from './audit.service.js';

const tx = {
  auditActorMapping: { createMany: vi.fn(), findUniqueOrThrow: vi.fn() },
  verificationAuditEvent: { create: vi.fn() },
  organizationAuditEvent: { create: vi.fn() },
  programAuditEvent: { create: vi.fn() },
};

const prisma = {
  verificationAuditEvent: { findMany: vi.fn() },
  auditActorMapping: { deleteMany: vi.fn() },
} as unknown as PrismaService;

const service = new AuditService(prisma);

beforeEach(() => {
  vi.resetAllMocks();
  tx.auditActorMapping.createMany.mockResolvedValue({ count: 1 });
  tx.auditActorMapping.findUniqueOrThrow.mockResolvedValue({
    actorRef: 'pseudonym',
  });
  tx.verificationAuditEvent.create.mockResolvedValue({ id: 'audit-id' });
  tx.organizationAuditEvent.create.mockResolvedValue({ id: 'org-audit-id' });
  tx.programAuditEvent.create.mockResolvedValue({ id: 'program-audit-id' });
});

describe('AuditService', () => {
  it('creates or reuses one pseudonym per account in the caller transaction', async () => {
    await expect(service.actorRefFor(tx as never, 'student-id')).resolves.toBe(
      'pseudonym'
    );

    expect(tx.auditActorMapping.createMany).toHaveBeenCalledWith({
      data: [{ accountId: 'student-id' }],
      skipDuplicates: true,
    });
    expect(tx.auditActorMapping.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { accountId: 'student-id' },
      select: { actorRef: true },
    });
  });

  it('reuses an existing pseudonym when the mapping row already exists', async () => {
    tx.auditActorMapping.createMany.mockResolvedValue({ count: 0 });

    await expect(service.actorRefFor(tx as never, 'student-id')).resolves.toBe(
      'pseudonym'
    );

    expect(tx.auditActorMapping.createMany).toHaveBeenCalledWith({
      data: [{ accountId: 'student-id' }],
      skipDuplicates: true,
    });
    expect(tx.auditActorMapping.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { accountId: 'student-id' },
      select: { actorRef: true },
    });
  });

  it('records one transition with pseudonymous actor data', async () => {
    await service.record(tx as never, {
      requestId: 'request-id',
      correlationId: 'correlation-id',
      actorRef: 'pseudonym',
      actorKind: 'STUDENT',
      transition: 'submit',
      fromState: 'no_request',
      toState: 'pending',
    });

    expect(tx.verificationAuditEvent.create).toHaveBeenCalledWith({
      data: {
        requestId: 'request-id',
        correlationId: 'correlation-id',
        actorRef: 'pseudonym',
        actorKind: 'STUDENT',
        transition: 'submit',
        fromState: 'no_request',
        toState: 'pending',
      },
    });
  });

  it('exports only allowlisted fields', async () => {
    prisma.verificationAuditEvent.findMany.mockResolvedValue([
      {
        id: 'audit-id',
        requestId: 'request-id',
        correlationId: 'correlation-id',
        actorRef: 'pseudonym',
        actorKind: 'REVIEWER',
        transition: 'approve',
        fromState: 'pending',
        toState: 'approved',
        createdAt: new Date(),
        passwordHash: 'secret-hash',
      },
    ]);

    const rows = await service.exportForCorrelation('correlation-id');

    expect(prisma.verificationAuditEvent.findMany).toHaveBeenCalledWith({
      where: { correlationId: 'correlation-id' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    expect(Object.keys(rows[0]).sort()).toEqual(
      [...AUDIT_EXPORT_FIELDS].sort()
    );
    expect(rows[0]).not.toHaveProperty('passwordHash');
  });

  it('erases only the actor mapping', async () => {
    prisma.auditActorMapping.deleteMany.mockResolvedValue({ count: 1 });

    await service.eraseActor('student-id');

    expect(prisma.auditActorMapping.deleteMany).toHaveBeenCalledWith({
      where: { accountId: 'student-id' },
    });
  });

  it('records an organization transition with pseudonymous actor data', async () => {
    await service.recordOrganization(tx as never, {
      organizationId: 'org-id',
      actorRef: 'pseudonym',
      actorKind: 'REVIEWER',
      transition: 'publish',
      fromStatus: 'DRAFT',
      toStatus: 'PUBLISHED',
    });

    expect(tx.organizationAuditEvent.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-id',
        actorRef: 'pseudonym',
        actorKind: 'REVIEWER',
        transition: 'publish',
        fromStatus: 'DRAFT',
        toStatus: 'PUBLISHED',
      },
    });
  });

  it('records a program transition with pseudonymous actor data', async () => {
    await service.recordProgram(tx as never, {
      programId: 'program-id',
      actorRef: 'pseudonym',
      actorKind: 'REVIEWER',
      transition: 'publish',
      fromStatus: 'DRAFT',
      toStatus: 'PUBLISHED',
    });

    expect(tx.programAuditEvent.create).toHaveBeenCalledWith({
      data: {
        programId: 'program-id',
        actorRef: 'pseudonym',
        actorKind: 'REVIEWER',
        transition: 'publish',
        fromStatus: 'DRAFT',
        toStatus: 'PUBLISHED',
      },
    });
  });
});
