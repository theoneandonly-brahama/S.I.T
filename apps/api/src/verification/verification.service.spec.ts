import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { VerificationService } from './verification.service.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadService } from '../upload/upload.service.js';
import { DuplicateDetectionService } from './duplicate-detection.service.js';

const now = new Date();
const CHECKSUM = 'a'.repeat(64);

const mockPrisma = {
  verificationRequest: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  verificationEvidence: {
    create: vi.fn(),
  },
  verificationDuplicateFlag: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
} as unknown as PrismaService;

const mockUploads = {
  findOwnedByIds: vi.fn(),
} as unknown as UploadService;

const mockDuplicates = {
  detect: vi.fn(),
} as unknown as DuplicateDetectionService;

const mockAudit = {
  actorRefFor: vi.fn(),
  record: vi.fn(),
} as unknown as AuditService;

const service = new VerificationService(
  mockPrisma,
  mockUploads,
  mockDuplicates,
  mockAudit
);

const input = {
  identityUploadId: 'new-identity',
  diplomaUploadId: 'new-diploma',
};

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: 'request-id',
    correlationId: 'stable-correlation-id',
    studentId: 'acc',
    state: 'rejected',
    attemptCount: 2,
    identityUploadId: 'old-identity',
    diplomaUploadId: 'old-diploma',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function own(ids: string[]) {
  return ids.map((id) => ({
    id,
    accountId: 'acc',
    mimeType: 'application/pdf',
    size: 100,
    checksum: CHECKSUM,
    purpose: id.includes('diploma')
      ? ('VERIFICATION_DIPLOMA' as const)
      : ('VERIFICATION_IDENTITY' as const),
    createdAt: now,
  }));
}

beforeEach(() => {
  vi.resetAllMocks();
  mockPrisma.verificationRequest.findUnique.mockResolvedValue(null);
  mockUploads.findOwnedByIds.mockImplementation(
    (_studentId: string, ids: string[]) => Promise.resolve(own(ids))
  );
  mockDuplicates.detect.mockResolvedValue([]);
  vi.mocked(mockAudit.actorRefFor).mockResolvedValue('pseudonym');
  vi.mocked(mockAudit.record).mockResolvedValue({ id: 'audit-id' });
  mockPrisma.verificationEvidence.create.mockImplementation(
    (args: { data: { slot: string; uploadId: string } }) =>
      Promise.resolve({
        id: `${args.data.slot.toLowerCase()}-evidence-id`,
        requestId: 'request-id',
        attemptNumber: 1,
        slot: args.data.slot,
        uploadId: args.data.uploadId,
        createdAt: now,
      })
  );
  mockPrisma.verificationDuplicateFlag.create.mockResolvedValue({});
  mockPrisma.$transaction.mockImplementation(
    (callback: (tx: unknown) => unknown) => callback(mockPrisma)
  );
});

describe('VerificationService', () => {
  it('creates attempt 1 with a generated correlation identifier', async () => {
    const created = request({ state: 'pending', attemptCount: 1 });
    mockPrisma.verificationRequest.create.mockResolvedValue(created);

    const result = await service.create('acc', input);

    expect(result).toEqual(created);
    expect(mockUploads.findOwnedByIds).toHaveBeenCalledWith('acc', [
      'new-identity',
      'new-diploma',
    ]);
    expect(mockPrisma.verificationRequest.create).toHaveBeenCalledWith({
      data: {
        correlationId: expect.stringMatching(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
        ),
        studentId: 'acc',
        state: 'pending',
        attemptCount: 1,
        identityUploadId: 'new-identity',
        diplomaUploadId: 'new-diploma',
      },
    });
  });

  it('refuses to create a second request for the same student', async () => {
    mockPrisma.verificationRequest.findUnique.mockResolvedValue(
      request({ state: 'pending', attemptCount: 1 })
    );

    await expect(service.create('acc', input)).rejects.toBeInstanceOf(
      ConflictException
    );
    expect(mockPrisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('maps a concurrent unique violation to a conflict', async () => {
    mockPrisma.verificationRequest.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate student', {
        code: 'P2002',
        clientVersion: 'test',
      })
    );

    await expect(service.create('acc', input)).rejects.toBeInstanceOf(
      ConflictException
    );
  });

  it('records one submit transition for a created request', async () => {
    const created = request({ state: 'pending', attemptCount: 1 });
    mockPrisma.verificationRequest.create.mockResolvedValue(created);

    await service.create('acc', input);

    expect(mockAudit.actorRefFor).toHaveBeenCalledWith(mockPrisma, 'acc');
    expect(mockAudit.record).toHaveBeenCalledTimes(1);
    expect(mockAudit.record).toHaveBeenCalledWith(mockPrisma, {
      requestId: 'request-id',
      correlationId: 'stable-correlation-id',
      actorRef: 'pseudonym',
      actorKind: 'STUDENT',
      transition: 'submit',
      fromState: 'no_request',
      toState: 'pending',
    });
  });

  it('writes immutable evidence for both slots on create', async () => {
    mockPrisma.verificationRequest.create.mockResolvedValue(
      request({ state: 'pending', attemptCount: 1 })
    );

    await service.create('acc', input);

    expect(mockPrisma.verificationEvidence.create).toHaveBeenCalledTimes(2);
    expect(mockPrisma.verificationEvidence.create).toHaveBeenNthCalledWith(1, {
      data: {
        requestId: 'request-id',
        attemptNumber: 1,
        slot: 'IDENTITY',
        uploadId: 'new-identity',
      },
    });
    expect(mockPrisma.verificationEvidence.create).toHaveBeenNthCalledWith(2, {
      data: {
        requestId: 'request-id',
        attemptNumber: 1,
        slot: 'DIPLOMA',
        uploadId: 'new-diploma',
      },
    });
  });

  it('attaches advisory flags to the matching evidence only', async () => {
    mockPrisma.verificationRequest.create.mockResolvedValue(
      request({ state: 'pending', attemptCount: 1 })
    );
    vi.mocked(mockDuplicates.detect).mockResolvedValue([
      {
        slot: 'IDENTITY',
        severity: 'WARNING',
        matchedUploadId: 'other-upload',
        createdAt: now,
      },
    ]);

    await service.create('acc', input);

    expect(mockPrisma.verificationDuplicateFlag.create).toHaveBeenCalledWith({
      data: {
        evidenceId: 'identity-evidence-id',
        slot: 'IDENTITY',
        severity: 'WARNING',
        matchedUploadId: 'other-upload',
        createdAt: now,
      },
    });
    expect(mockPrisma.verificationDuplicateFlag.create).toHaveBeenCalledTimes(
      1
    );
  });

  it('refuses the same upload in both slots', async () => {
    await expect(
      service.create('acc', {
        identityUploadId: 'same',
        diplomaUploadId: 'same',
      })
    ).rejects.toThrow(BadRequestException);
    expect(mockUploads.findOwnedByIds).not.toHaveBeenCalled();
    expect(mockPrisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('refuses uploads that are not owned by the student', async () => {
    mockUploads.findOwnedByIds.mockResolvedValue(own(['new-identity']));

    await expect(service.create('acc', input)).rejects.toThrow(
      BadRequestException
    );
    expect(mockPrisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('refuses an identity upload stored under the wrong purpose', async () => {
    mockUploads.findOwnedByIds.mockResolvedValue([
      ...own(['new-diploma']),
      { ...own(['new-identity'])[0], purpose: 'GENERAL' },
    ]);

    await expect(service.create('acc', input)).rejects.toThrow(
      /VERIFICATION_IDENTITY/
    );
    expect(mockPrisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('refuses a diploma upload stored under the identity purpose', async () => {
    mockUploads.findOwnedByIds.mockResolvedValue([
      ...own(['new-identity']),
      { ...own(['new-diploma'])[0], purpose: 'VERIFICATION_IDENTITY' },
    ]);

    await expect(service.create('acc', input)).rejects.toThrow(
      /VERIFICATION_DIPLOMA/
    );
    expect(mockPrisma.verificationRequest.create).not.toHaveBeenCalled();
  });

  it('does not read upload rows through the verification Prisma delegate', () => {
    expect(mockPrisma).not.toHaveProperty('upload');
  });

  describe('submit', () => {
    it('increments the attempt and preserves the correlation identifier', async () => {
      const current = request({ attemptCount: 1 });
      const updated = request({
        state: 'pending',
        attemptCount: 2,
        identityUploadId: 'new-identity',
        diplomaUploadId: 'new-diploma',
      });
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(current);
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        updated
      );

      const result = await service.submit('acc', 'request-id', input);

      expect(result.correlationId).toBe('stable-correlation-id');
      expect(mockPrisma.verificationRequest.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'request-id',
          studentId: 'acc',
          correlationId: 'stable-correlation-id',
          attemptCount: 1,
          state: 'rejected',
        },
        data: {
          state: 'pending',
          attemptCount: 2,
          identityUploadId: 'new-identity',
          diplomaUploadId: 'new-diploma',
          rejectionCategory: null,
          rejectionDetail: null,
        },
      });
      expect(mockPrisma.verificationRequest.create).not.toHaveBeenCalled();
    });

    it('records one resubmit transition with the stable correlation identifier', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(
        request({ attemptCount: 1 })
      );
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'pending', attemptCount: 2 })
      );

      await service.submit('acc', 'request-id', input);

      expect(mockAudit.record).toHaveBeenCalledTimes(1);
      expect(mockAudit.record).toHaveBeenCalledWith(mockPrisma, {
        requestId: 'request-id',
        correlationId: 'stable-correlation-id',
        actorRef: 'pseudonym',
        actorKind: 'STUDENT',
        transition: 'submit',
        fromState: 'rejected',
        toState: 'pending',
      });
    });

    it('writes a new immutable evidence pair for the new attempt', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(
        request({ attemptCount: 2 })
      );
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'exhausted', attemptCount: 3 })
      );

      await service.submit('acc', 'request-id', input);

      expect(mockPrisma.verificationEvidence.create).toHaveBeenCalledTimes(2);
      expect(mockPrisma.verificationEvidence.create).toHaveBeenCalledWith({
        data: {
          requestId: 'request-id',
          attemptNumber: 3,
          slot: 'DIPLOMA',
          uploadId: 'new-diploma',
        },
      });
    });

    it('moves a third rejected attempt to exhausted', async () => {
      const current = request({ attemptCount: 2 });
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(current);
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'exhausted', attemptCount: 3 })
      );

      await service.submit('acc', 'request-id', input);

      expect(mockPrisma.verificationRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            state: 'exhausted',
            attemptCount: 3,
          }),
        })
      );
    });

    it('does not change the attempt outcome when a duplicate is found', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(
        request({ attemptCount: 1 })
      );
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'pending', attemptCount: 2 })
      );
      vi.mocked(mockDuplicates.detect).mockResolvedValue([
        {
          slot: 'DIPLOMA',
          severity: 'WARNING',
          matchedUploadId: 'other-upload',
          createdAt: now,
        },
      ]);

      await service.submit('acc', 'request-id', input);

      expect(mockPrisma.verificationRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            state: 'pending',
            attemptCount: 2,
          }),
        })
      );
      expect(mockPrisma.verificationDuplicateFlag.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slot: 'DIPLOMA' }),
        })
      );
    });

    it('refuses a fourth submission with 409', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(
        request({ state: 'exhausted', attemptCount: 3 })
      );

      await expect(service.submit('acc', 'request-id', input)).rejects.toThrow(
        ConflictException
      );
      expect(mockPrisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to resubmit a pending request', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(
        request({ state: 'pending', attemptCount: 1 })
      );

      await expect(service.submit('acc', 'request-id', input)).rejects.toThrow(
        ConflictException
      );
      expect(mockPrisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a request owned by another student', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(null);

      await expect(service.submit('acc', 'request-id', input)).rejects.toThrow(
        NotFoundException
      );
      expect(mockPrisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a lost conditional update race', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.submit('acc', 'request-id', input)).rejects.toThrow(
        ConflictException
      );
      expect(
        mockPrisma.verificationRequest.findUniqueOrThrow
      ).not.toHaveBeenCalled();
    });
  });

  describe('getStatus', () => {
    it('loads the latest request with ordered evidence and flags', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());

      const result = await service.getStatus('acc');

      expect(result).toEqual(request());
      expect(mockPrisma.verificationRequest.findFirst).toHaveBeenCalledWith({
        where: { studentId: 'acc' },
        orderBy: { createdAt: 'desc' },
        include: {
          evidence: {
            orderBy: [{ attemptNumber: 'asc' }, { slot: 'asc' }],
            include: { flags: { orderBy: { createdAt: 'asc' } } },
          },
        },
      });
    });

    it('returns 404 when the student has no request', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(null);

      await expect(service.getStatus('acc')).rejects.toThrow(NotFoundException);
    });
  });
});
