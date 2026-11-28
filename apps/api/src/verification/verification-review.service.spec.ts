import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { VerificationNotificationService } from '../notification/verification-notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadService } from '../upload/upload.service.js';
import { VerificationReviewService } from './verification-review.service.js';

const now = new Date();

const mockPrisma = {
  verificationRequest: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  $transaction: vi.fn(),
} as unknown as PrismaService;

const mockNotifications = {
  record: vi.fn(),
} as unknown as VerificationNotificationService;

const mockAudit = {
  actorRefFor: vi.fn(),
  record: vi.fn(),
} as unknown as AuditService;

const mockUploads = {
  getEvidenceAccess: vi.fn(),
} as unknown as UploadService;

const service = new VerificationReviewService(
  mockPrisma,
  mockNotifications,
  mockAudit,
  mockUploads
);

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: 'request-id',
    correlationId: 'stable-correlation-id',
    studentId: 'student-id',
    state: 'pending',
    attemptCount: 1,
    identityUploadId: 'identity-id',
    diplomaUploadId: 'diploma-id',
    rejectionCategory: null,
    rejectionDetail: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

const rejectionReason = {
  category: 'DOCUMENT_QUALITY' as const,
  detail: 'Identity document is blurred.',
};

beforeEach(() => {
  vi.resetAllMocks();
  mockPrisma.$transaction.mockImplementation(
    (callback: (tx: unknown) => unknown) => callback(mockPrisma)
  );
  mockNotifications.record.mockResolvedValue({ id: 'notification-id' });
  vi.mocked(mockAudit.actorRefFor).mockResolvedValue('reviewer-pseudonym');
  vi.mocked(mockAudit.record).mockResolvedValue({ id: 'audit-id' });
});

describe('VerificationReviewService', () => {
  describe('queue', () => {
    it('loads pending requests oldest first with full flag detail', async () => {
      mockPrisma.verificationRequest.findMany.mockResolvedValue([]);

      await expect(service.queue()).resolves.toEqual([]);
      expect(mockPrisma.verificationRequest.findMany).toHaveBeenCalledWith({
        where: { state: 'pending' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: {
          evidence: {
            orderBy: [{ attemptNumber: 'asc' }, { slot: 'asc' }],
            include: {
              flags: { orderBy: { createdAt: 'asc' } },
              upload: true,
            },
          },
        },
      });
    });
  });

  describe('evidenceAccess', () => {
    const signed = {
      id: 'identity-id',
      accountId: 'student-id',
      originalName: 'identity.png',
      storageKey: 'identity-key.png',
      mimeType: 'image/png',
      size: 100,
      checksum: null,
      purpose: 'VERIFICATION_IDENTITY',
      downloadUrl: 'https://storage.test/identity-key.png',
      expiresAt: new Date(now.getTime() + 900_000),
    };

    it('presigns an evidence upload on an eligible pending request', async () => {
      vi.mocked(mockPrisma.verificationRequest.findUnique).mockResolvedValue({
        ...request(),
        evidence: [{ uploadId: 'identity-id' }],
      } as never);
      vi.mocked(mockUploads.getEvidenceAccess).mockResolvedValue(
        signed as never
      );

      await expect(
        service.evidenceAccess('reviewer-id', 'request-id', 'identity-id')
      ).resolves.toEqual(signed);
      expect(mockPrisma.verificationRequest.findUnique).toHaveBeenCalledWith({
        where: { id: 'request-id' },
        include: {
          evidence: {
            where: { uploadId: 'identity-id' },
            select: { uploadId: true },
          },
        },
      });
      expect(mockUploads.getEvidenceAccess).toHaveBeenCalledWith('identity-id');
    });

    it('refuses self-review and decided requests', async () => {
      vi.mocked(mockPrisma.verificationRequest.findUnique)
        .mockResolvedValueOnce({
          ...request(),
          evidence: [{ uploadId: 'identity-id' }],
        } as never)
        .mockResolvedValueOnce({
          ...request({ state: 'approved' }),
          evidence: [{ uploadId: 'identity-id' }],
        } as never);

      await expect(
        service.evidenceAccess('student-id', 'request-id', 'identity-id')
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.evidenceAccess('reviewer-id', 'request-id', 'identity-id')
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockUploads.getEvidenceAccess).not.toHaveBeenCalled();
    });

    it('refuses an upload that is not evidence on the request', async () => {
      vi.mocked(mockPrisma.verificationRequest.findUnique).mockResolvedValue({
        ...request(),
        evidence: [],
      } as never);

      await expect(
        service.evidenceAccess('reviewer-id', 'request-id', 'other-upload-id')
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockUploads.getEvidenceAccess).not.toHaveBeenCalled();
    });
  });

  describe('decide', () => {
    it('approves a pending request and records an approval notification', async () => {
      const current = request();
      const updated = request({ state: 'approved' });
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(current);
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        updated
      );

      await expect(
        service.decide('reviewer-id', 'request-id', 'approved')
      ).resolves.toEqual(updated);
      expect(mockPrisma.verificationRequest.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'request-id',
          studentId: 'student-id',
          correlationId: 'stable-correlation-id',
          attemptCount: 1,
          state: 'pending',
        },
        data: {
          state: 'approved',
          rejectionCategory: null,
          rejectionDetail: null,
        },
      });
      expect(mockNotifications.record).toHaveBeenCalledWith(mockPrisma, {
        requestId: 'request-id',
        accountId: 'student-id',
        correlationId: 'stable-correlation-id',
        decision: 'approved',
        reason: undefined,
      });
    });

    it('records an approval transition with a reviewer pseudonym', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'approved' })
      );

      await service.decide('reviewer-id', 'request-id', 'approved');

      expect(mockAudit.actorRefFor).toHaveBeenCalledWith(
        mockPrisma,
        'reviewer-id'
      );
      expect(mockAudit.record).toHaveBeenCalledWith(mockPrisma, {
        requestId: 'request-id',
        correlationId: 'stable-correlation-id',
        actorRef: 'reviewer-pseudonym',
        actorKind: 'REVIEWER',
        transition: 'approve',
        fromState: 'pending',
        toState: 'approved',
      });
    });

    it('rejects with a normalized reason and records a rejection notification', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'rejected' })
      );

      await service.decide('reviewer-id', 'request-id', 'rejected', {
        category: 'DOCUMENT_QUALITY',
        detail: '  Identity document is blurred.  ',
      });

      expect(mockPrisma.verificationRequest.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            state: 'rejected',
            rejectionCategory: 'DOCUMENT_QUALITY',
            rejectionDetail: 'Identity document is blurred.',
          },
        })
      );
      expect(mockNotifications.record).toHaveBeenCalledWith(
        mockPrisma,
        expect.objectContaining({
          decision: 'rejected',
          reason: rejectionReason,
        })
      );
    });

    it('records a rejection transition without putting the reason in audit fields', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'rejected' })
      );

      await service.decide('reviewer-id', 'request-id', 'rejected', {
        category: 'DOCUMENT_QUALITY',
        detail: 'Identity document is blurred.',
      });

      expect(mockAudit.record).toHaveBeenCalledWith(mockPrisma, {
        requestId: 'request-id',
        correlationId: 'stable-correlation-id',
        actorRef: 'reviewer-pseudonym',
        actorKind: 'REVIEWER',
        transition: 'reject',
        fromState: 'pending',
        toState: 'rejected',
      });
      expect(mockAudit.record).toHaveBeenCalledTimes(1);
    });

    it('refuses rejection without a reason', async () => {
      await expect(
        service.decide('reviewer-id', 'request-id', 'rejected')
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.verificationRequest.findFirst).not.toHaveBeenCalled();
    });

    it('refuses approval carrying a reason', async () => {
      await expect(
        service.decide('reviewer-id', 'request-id', 'approved', rejectionReason)
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.verificationRequest.findFirst).not.toHaveBeenCalled();
    });

    it('refuses a reviewer deciding their own request', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());

      await expect(
        service.decide('student-id', 'request-id', 'approved')
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a non-pending request with 409', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(
        request({ state: 'rejected' })
      );

      await expect(
        service.decide('reviewer-id', 'request-id', 'approved')
      ).rejects.toThrow(ConflictException);
      expect(mockPrisma.verificationRequest.updateMany).not.toHaveBeenCalled();
    });

    it('returns 404 for an unknown request', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(null);

      await expect(
        service.decide('reviewer-id', 'request-id', 'approved')
      ).rejects.toThrow(NotFoundException);
    });

    it('returns 409 when a concurrent decision wins', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.decide('reviewer-id', 'request-id', 'approved')
      ).rejects.toThrow(ConflictException);
      expect(
        mockPrisma.verificationRequest.findUniqueOrThrow
      ).not.toHaveBeenCalled();
    });

    it('propagates a notification failure so the transaction can roll back', async () => {
      mockPrisma.verificationRequest.findFirst.mockResolvedValue(request());
      mockPrisma.verificationRequest.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.verificationRequest.findUniqueOrThrow.mockResolvedValue(
        request({ state: 'approved' })
      );
      mockNotifications.record.mockRejectedValue(new Error('mail offline'));

      await expect(
        service.decide('reviewer-id', 'request-id', 'approved')
      ).rejects.toThrow('mail offline');
    });
  });
});
