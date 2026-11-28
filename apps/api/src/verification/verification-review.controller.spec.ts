import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { VerificationReviewService } from './verification-review.service.js';
import { VerificationReviewController } from './verification-review.controller.js';

const now = new Date();

const queueRow = {
  id: 'request-id',
  correlationId: 'stable-correlation-id',
  studentId: 'student-id',
  state: 'pending' as const,
  attemptCount: 1,
  identityUploadId: 'identity-id',
  diplomaUploadId: 'diploma-id',
  createdAt: now,
  updatedAt: now,
  evidence: [
    {
      id: 'evidence-id',
      requestId: 'request-id',
      attemptNumber: 1,
      slot: 'IDENTITY' as const,
      uploadId: 'identity-id',
      originalName: 'identity.png',
      mimeType: 'image/png',
      size: 100,
      upload: {
        originalName: 'identity.png',
        mimeType: 'image/png',
        size: 100,
      },
      createdAt: now,
      flags: [
        {
          id: 'flag-id',
          evidenceId: 'evidence-id',
          slot: 'IDENTITY' as const,
          severity: 'WARNING' as const,
          matchedUploadId: 'other-account-upload',
          createdAt: now,
        },
      ],
    },
  ],
};

const mockService = {
  queue: vi.fn(),
  decide: vi.fn(),
  evidenceAccess: vi.fn(),
} as unknown as VerificationReviewService;

const controller = new VerificationReviewController(mockService);

beforeEach(() => {
  vi.resetAllMocks();
  mockService.queue.mockResolvedValue([queueRow]);
  mockService.decide.mockResolvedValue(queueRow);
});

describe('VerificationReviewController', () => {
  it('requires reviewer platform roles', () => {
    expect(
      new Reflector().get(ROLES_KEY, VerificationReviewController)
    ).toEqual([
      Role.SUB_ADMINISTRATOR,
      Role.SUPER_ADMINISTRATOR,
      Role.PLATFORM_STAFF,
    ]);
  });

  it('maps queue rows with full flag detail', async () => {
    const result = await controller.queue();

    expect(result).toHaveLength(1);
    expect(result[0].stateLabel).toBe('pending - awaiting review');
    expect(result[0].evidence[0].flags[0]).toEqual({
      slot: 'IDENTITY',
      severity: 'WARNING',
      matchedUploadId: 'other-account-upload',
      createdAt: now,
    });
    expect(result[0].evidence[0].originalName).toBe('identity.png');
    expect(result[0].evidence[0].mimeType).toBe('image/png');
    expect(result[0].evidence[0]).not.toHaveProperty('storageKey');
  });

  it('passes the reviewer identity and evidence id to the content service', async () => {
    const user = {
      sub: 'reviewer-id',
      email: 'reviewer@example.test',
      role: Role.SUB_ADMINISTRATOR,
    };
    const access = { downloadUrl: 'https://storage.test/identity.png' };
    mockService.evidenceAccess.mockResolvedValue(access);

    await expect(
      controller.evidenceContent(user, 'request-id', 'identity-id')
    ).resolves.toBe(access);
    expect(mockService.evidenceAccess).toHaveBeenCalledWith(
      'reviewer-id',
      'request-id',
      'identity-id'
    );
  });

  it('passes the reviewer identity, decision and reason to the service', async () => {
    const user = {
      sub: 'reviewer-id',
      email: 'reviewer@example.test',
      role: Role.SUB_ADMINISTRATOR,
    };
    const reason = {
      category: 'DOCUMENT_QUALITY' as const,
      detail: 'Identity document is blurred.',
    };

    await controller.decide(user, 'request-id', {
      decision: 'rejected',
      reason,
    });

    expect(mockService.decide).toHaveBeenCalledWith(
      'reviewer-id',
      'request-id',
      'rejected',
      reason
    );
  });
});
