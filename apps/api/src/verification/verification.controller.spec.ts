import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VerificationController } from './verification.controller.js';
import { VerificationService } from './verification.service.js';

const now = new Date();

const statusRow = {
  id: 'request-id',
  correlationId: 'stable-correlation-id',
  studentId: 'acc',
  state: 'rejected' as const,
  attemptCount: 2,
  identityUploadId: 'identity-id',
  diplomaUploadId: 'diploma-id',
  rejectionCategory: 'DOCUMENT_QUALITY' as const,
  rejectionDetail: 'Identity document is blurred.',
  createdAt: now,
  updatedAt: now,
  evidence: [
    {
      id: 'evidence-id',
      requestId: 'request-id',
      attemptNumber: 1,
      slot: 'IDENTITY' as const,
      uploadId: 'identity-id',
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
  getStatus: vi.fn(),
} as unknown as VerificationService;

const controller = new VerificationController(mockService);

beforeEach(() => {
  vi.resetAllMocks();
  mockService.getStatus.mockResolvedValue(statusRow);
});

describe('VerificationController status read', () => {
  it('uses the current user id rather than a client-supplied student id', async () => {
    await controller.status({ sub: 'acc', email: 'student@example.test' });

    expect(mockService.getStatus).toHaveBeenCalledWith('acc');
  });

  it('returns the exact figure label from persisted state', async () => {
    const result = await controller.status({
      sub: 'acc',
      email: 'student@example.test',
    });

    expect(result.stateLabel).toBe('rejected - attempt 1 or 2');
    expect(result.correlationId).toBe('stable-correlation-id');
    expect(result.attemptCount).toBe(2);
  });

  it('exposes evidence and flags without the matched upload id', async () => {
    const result = await controller.status({
      sub: 'acc',
      email: 'student@example.test',
    });

    expect(result.evidence).toHaveLength(1);
    expect(result.evidence[0]).toEqual({
      attemptNumber: 1,
      slot: 'IDENTITY',
      uploadId: 'identity-id',
      createdAt: now,
      flags: [
        {
          slot: 'IDENTITY',
          severity: 'WARNING',
          createdAt: now,
        },
      ],
    });
    expect(result.evidence[0].flags[0]).not.toHaveProperty('matchedUploadId');
  });

  it('carries the structured rejection reason to the student', async () => {
    const result = await controller.status({
      sub: 'acc',
      email: 'student@example.test',
    });

    expect(result.rejectionReason).toEqual({
      category: 'DOCUMENT_QUALITY',
      detail: 'Identity document is blurred.',
    });
  });

  it('reports no reason for a non-rejected request', async () => {
    mockService.getStatus.mockResolvedValue({
      ...statusRow,
      state: 'pending',
      rejectionCategory: null,
      rejectionDetail: null,
    });

    const result = await controller.status({
      sub: 'acc',
      email: 'student@example.test',
    });

    expect(result.rejectionReason).toBeNull();
  });
});
