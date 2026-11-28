import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UploadService } from '../upload/upload.service.js';
import {
  DuplicateDetectionService,
  VERIFICATION_PURPOSE_BY_SLOT,
} from './duplicate-detection.service.js';

const mockUploads = {
  findChecksumsByPurpose: vi.fn(),
} as unknown as UploadService;

const service = new DuplicateDetectionService(mockUploads);

const CHECKSUM = 'a'.repeat(64);

function owned(
  purpose: 'VERIFICATION_IDENTITY' | 'VERIFICATION_DIPLOMA',
  overrides: Record<string, unknown> = {}
) {
  return {
    id: `${purpose.toLowerCase()}-id`,
    accountId: 'acc',
    mimeType: 'application/pdf',
    size: 100,
    checksum: CHECKSUM,
    purpose,
    createdAt: new Date(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockUploads.findChecksumsByPurpose.mockResolvedValue([]);
});

describe('DuplicateDetectionService', () => {
  it('maps each slot to one verification purpose only', () => {
    expect(VERIFICATION_PURPOSE_BY_SLOT).toEqual({
      IDENTITY: 'VERIFICATION_IDENTITY',
      DIPLOMA: 'VERIFICATION_DIPLOMA',
    });
  });

  it('flags a same-slot checksum reused by another account', async () => {
    vi.mocked(mockUploads.findChecksumsByPurpose).mockResolvedValue([
      {
        id: 'other-account-upload',
        accountId: 'other',
        checksum: CHECKSUM,
        purpose: 'VERIFICATION_IDENTITY',
        createdAt: new Date(),
      },
    ]);

    const flags = await service.detect([owned('VERIFICATION_IDENTITY')]);

    expect(flags).toEqual([
      expect.objectContaining({
        slot: 'IDENTITY',
        severity: 'WARNING',
        matchedUploadId: 'other-account-upload',
      }),
    ]);
  });

  it('queries same-slot candidates and excludes the current upload', async () => {
    await service.detect([owned('VERIFICATION_DIPLOMA')]);

    expect(mockUploads.findChecksumsByPurpose).toHaveBeenCalledWith(
      'VERIFICATION_DIPLOMA',
      'verification_diploma-id'
    );
  });

  it('ignores candidates with a different checksum', async () => {
    vi.mocked(mockUploads.findChecksumsByPurpose).mockResolvedValue([
      {
        id: 'different',
        accountId: 'other',
        checksum: 'b'.repeat(64),
        purpose: 'VERIFICATION_DIPLOMA',
        createdAt: new Date(),
      },
    ]);

    await expect(
      service.detect([owned('VERIFICATION_DIPLOMA')])
    ).resolves.toEqual([]);
  });

  it('does not compare an upload without a checksum', async () => {
    await expect(
      service.detect([owned('VERIFICATION_IDENTITY', { checksum: null })])
    ).resolves.toEqual([]);
    expect(mockUploads.findChecksumsByPurpose).not.toHaveBeenCalled();
  });
});
