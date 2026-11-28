import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { UploadService } from './upload.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ObjectStoragePort } from '../storage/storage-contract.js';
import {
  PROFILE_CV_MAX_SIZE,
  PROFILE_PHOTO_MAX_SIZE,
  VERIFICATION_IDENTITY_MAX_SIZE,
} from './upload.constants.js';

const mockPrisma = {
  upload: {
    create: vi.fn(),
    findUnique: vi.fn(),
    delete: vi.fn(),
    findMany: vi.fn(),
  },
} as unknown as PrismaService;

const mockStorage = {
  put: vi.fn(),
  get: vi.fn(),
  delete: vi.fn(),
  presignGet: vi.fn(),
};

const now = new Date();

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const PDF_BYTES = Buffer.from('%PDF-1.4');

function storedUpload(overrides: Record<string, unknown> = {}) {
  return {
    id: '1',
    accountId: 'acc',
    originalName: 'file',
    storageKey: 'random-key',
    mimeType: 'image/png',
    size: 100,
    checksum: 'a'.repeat(64),
    purpose: 'GENERAL',
    createdAt: now,
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  mockStorage.presignGet.mockResolvedValue({
    url: 'http://127.0.0.1:9000/sit-uploads/key?X-Amz-Expires=900',
    expiresAt: new Date(now.getTime() + 900_000),
  });
});

describe('UploadService', () => {
  const service = new UploadService(
    mockPrisma,
    mockStorage as unknown as ObjectStoragePort
  );

  it('rejects a general file larger than the configured maximum', async () => {
    await expect(
      service.uploadFile('acc', {
        originalname: 'big.pdf',
        mimetype: 'application/pdf',
        size: 10 * 1024 * 1024,
        buffer: Buffer.alloc(10),
      })
    ).rejects.toThrow(BadRequestException);
    expect(mockStorage.put).not.toHaveBeenCalled();
  });

  it('rejects a disallowed general MIME type', async () => {
    await expect(
      service.uploadFile('acc', {
        originalname: 'script.sh',
        mimetype: 'application/x-shellscript',
        size: 100,
        buffer: Buffer.alloc(10),
      })
    ).rejects.toThrow(BadRequestException);
  });

  it('stores bytes through the port under a random key', async () => {
    mockPrisma.upload.create.mockImplementation((args: { data: object }) =>
      Promise.resolve(storedUpload(args.data))
    );

    const result = await service.uploadFile('acc', {
      originalname: '../../etc/passwd',
      mimetype: 'image/jpeg',
      size: 100,
      buffer: JPEG_BYTES,
    });

    expect(result.storageKey).not.toContain('passwd');
    expect(result.storageKey).toMatch(/\.jpg$/);
    expect(mockStorage.put).toHaveBeenCalledWith(
      result.storageKey,
      JPEG_BYTES,
      'image/jpeg',
      expect.stringMatching(/^[a-f0-9]{64}$/)
    );
    expect(mockPrisma.upload.create).toHaveBeenCalledWith({
      data: {
        accountId: 'acc',
        originalName: '../../etc/passwd',
        storageKey: result.storageKey,
        mimeType: 'image/jpeg',
        size: 100,
        checksum: expect.stringMatching(/^[a-f0-9]{64}$/),
        purpose: 'GENERAL',
      },
    });
  });

  it('removes the object when the metadata write fails', async () => {
    mockPrisma.upload.create.mockRejectedValue(new Error('database offline'));

    await expect(
      service.uploadFile('acc', {
        originalname: 'real.png',
        mimetype: 'image/png',
        size: 100,
        buffer: PNG_BYTES,
      })
    ).rejects.toThrow('database offline');

    expect(mockStorage.put).toHaveBeenCalledTimes(1);
    expect(mockStorage.delete).toHaveBeenCalledTimes(1);
  });

  it('rejects a profile photo larger than 2 MB', async () => {
    await expect(
      service.uploadFile(
        'acc',
        {
          originalname: 'big.png',
          mimetype: 'image/png',
          size: PROFILE_PHOTO_MAX_SIZE + 1,
          buffer: Buffer.alloc(10),
        },
        'PROFILE_PHOTO'
      )
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a profile photo that is not JPEG or PNG', async () => {
    await expect(
      service.uploadFile(
        'acc',
        {
          originalname: 'photo.gif',
          mimetype: 'image/gif',
          size: 100,
          buffer: Buffer.alloc(10),
        },
        'PROFILE_PHOTO'
      )
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts a profile photo at the 2 MB limit and stores the slot', async () => {
    mockPrisma.upload.create.mockResolvedValue(
      storedUpload({
        originalName: 'me.jpg',
        storageKey: 'random-key.jpg',
        mimeType: 'image/jpeg',
        size: PROFILE_PHOTO_MAX_SIZE,
        purpose: 'PROFILE_PHOTO',
      })
    );

    const result = await service.uploadFile(
      'acc',
      {
        originalname: 'me.jpg',
        mimetype: 'image/jpeg',
        size: PROFILE_PHOTO_MAX_SIZE,
        buffer: JPEG_BYTES,
      },
      'PROFILE_PHOTO'
    );

    expect(result.purpose).toBe('PROFILE_PHOTO');
    expect(mockPrisma.upload.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purpose: 'PROFILE_PHOTO',
        size: PROFILE_PHOTO_MAX_SIZE,
      }),
    });
  });

  it('rejects a CV larger than 5 MB', async () => {
    await expect(
      service.uploadFile(
        'acc',
        {
          originalname: 'big.pdf',
          mimetype: 'application/pdf',
          size: PROFILE_CV_MAX_SIZE + 1,
          buffer: Buffer.alloc(10),
        },
        'PROFILE_CV'
      )
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a CV that is not a PDF', async () => {
    await expect(
      service.uploadFile(
        'acc',
        {
          originalname: 'cv.png',
          mimetype: 'image/png',
          size: 100,
          buffer: Buffer.alloc(10),
        },
        'PROFILE_CV'
      )
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts a CV at the 5 MB limit and stores the slot', async () => {
    mockPrisma.upload.create.mockResolvedValue(
      storedUpload({
        originalName: 'cv.pdf',
        storageKey: 'random-key.pdf',
        mimeType: 'application/pdf',
        size: PROFILE_CV_MAX_SIZE,
        purpose: 'PROFILE_CV',
      })
    );

    const result = await service.uploadFile(
      'acc',
      {
        originalname: 'cv.pdf',
        mimetype: 'application/pdf',
        size: PROFILE_CV_MAX_SIZE,
        buffer: PDF_BYTES,
      },
      'PROFILE_CV'
    );

    expect(result.purpose).toBe('PROFILE_CV');
    expect(mockPrisma.upload.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        purpose: 'PROFILE_CV',
        size: PROFILE_CV_MAX_SIZE,
      }),
    });
  });

  it('returns a provider URL with a fifteen-minute expiry', async () => {
    mockPrisma.upload.findUnique.mockResolvedValue(
      storedUpload({
        storageKey: 'cv-key.pdf',
        originalName: 'my cv.pdf',
        mimeType: 'application/pdf',
        purpose: 'PROFILE_CV',
      })
    );

    const result = await service.getSignedAccess('acc', 'cv-key.pdf');

    expect(result.purpose).toBe('PROFILE_CV');
    expect(result.downloadUrl).toContain('X-Amz-Expires=900');
    expect(result.expiresAt.getTime()).toBe(now.getTime() + 900_000);
    expect(mockStorage.presignGet).toHaveBeenCalledWith(
      'cv-key.pdf',
      {
        contentType: 'application/pdf',
        contentDisposition: 'attachment; filename="my_cv.pdf"',
      },
      900
    );
    expect(result).not.toHaveProperty('accessToken');
  });

  it('refuses signed access to another account with 401', async () => {
    mockPrisma.upload.findUnique.mockResolvedValue(
      storedUpload({ accountId: 'other', storageKey: 'cv-key.pdf' })
    );

    await expect(service.getSignedAccess('acc', 'cv-key.pdf')).rejects.toThrow(
      UnauthorizedException
    );
    expect(mockStorage.presignGet).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown storage key', async () => {
    mockPrisma.upload.findUnique.mockResolvedValue(null);

    await expect(service.getSignedAccess('acc', 'unknown.pdf')).rejects.toThrow(
      NotFoundException
    );
  });

  it('deletes the object before removing the metadata row', async () => {
    mockPrisma.upload.findUnique.mockResolvedValue(
      storedUpload({ storageKey: 'cv-key.pdf' })
    );

    await service.deleteUpload('acc', 'cv-key.pdf');

    expect(mockStorage.delete).toHaveBeenCalledWith('cv-key.pdf');
    expect(mockPrisma.upload.delete).toHaveBeenCalledWith({
      where: { storageKey: 'cv-key.pdf' },
    });
  });

  it('refuses to delete another account’s object', async () => {
    mockPrisma.upload.findUnique.mockResolvedValue(
      storedUpload({ accountId: 'other', storageKey: 'cv-key.pdf' })
    );

    await expect(service.deleteUpload('acc', 'cv-key.pdf')).rejects.toThrow(
      UnauthorizedException
    );
    expect(mockStorage.delete).not.toHaveBeenCalled();
  });

  it('rejects content whose magic bytes do not match the declared PNG type', async () => {
    await expect(
      service.uploadFile('acc', {
        originalname: 'fake.png',
        mimetype: 'image/png',
        size: 100,
        buffer: PDF_BYTES,
      })
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.upload.create).not.toHaveBeenCalled();
  });

  it('rejects content whose magic bytes do not match the declared PDF type', async () => {
    await expect(
      service.uploadFile('acc', {
        originalname: 'fake.pdf',
        mimetype: 'application/pdf',
        size: 100,
        buffer: PNG_BYTES,
      })
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.upload.create).not.toHaveBeenCalled();
  });

  it('rejects an empty buffer declared as an image', async () => {
    await expect(
      service.uploadFile('acc', {
        originalname: 'empty.png',
        mimetype: 'image/png',
        size: 0,
        buffer: Buffer.alloc(0),
      })
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts a general PNG whose signature matches', async () => {
    mockPrisma.upload.create.mockResolvedValue(
      storedUpload({ originalName: 'real.png', mimeType: 'image/png' })
    );

    const result = await service.uploadFile('acc', {
      originalname: 'real.png',
      mimetype: 'image/png',
      size: 100,
      buffer: PNG_BYTES,
    });

    expect(result.mimeType).toBe('image/png');
  });

  describe('findOwnedByIds', () => {
    it('queries only the requested identifiers owned by the account', async () => {
      const owned = {
        id: 'identity-id',
        accountId: 'acc',
        mimeType: 'application/pdf',
        size: 100,
        purpose: 'GENERAL',
        createdAt: now,
      };
      mockPrisma.upload.findMany.mockResolvedValue([owned]);

      const result = await service.findOwnedByIds('acc', [
        'identity-id',
        'diploma-id',
      ]);

      expect(result).toEqual([owned]);
      expect(mockPrisma.upload.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['identity-id', 'diploma-id'] },
          accountId: 'acc',
        },
        select: {
          id: true,
          accountId: true,
          mimeType: true,
          size: true,
          checksum: true,
          purpose: true,
          createdAt: true,
        },
      });
    });

    it('deduplicates repeated identifiers', async () => {
      mockPrisma.upload.findMany.mockResolvedValue([]);

      await service.findOwnedByIds('acc', ['same-id', 'same-id', 'other-id']);

      expect(mockPrisma.upload.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['same-id', 'other-id'] }, accountId: 'acc' },
        })
      );
    });

    it('returns an empty list without querying when no identifiers are given', async () => {
      await expect(service.findOwnedByIds('acc', [])).resolves.toEqual([]);
      expect(mockPrisma.upload.findMany).not.toHaveBeenCalled();
    });

    it('does not select storage keys or original filenames', async () => {
      mockPrisma.upload.findMany.mockResolvedValue([]);

      await service.findOwnedByIds('acc', ['id']);

      const args = mockPrisma.upload.findMany.mock.calls[0][0] as {
        select: Record<string, boolean>;
      };
      expect(args.select).not.toHaveProperty('storageKey');
      expect(args.select).not.toHaveProperty('originalName');
    });
  });

  describe('verification upload policies', () => {
    it.each(['VERIFICATION_IDENTITY', 'VERIFICATION_DIPLOMA'] as const)(
      'accepts PDF, JPEG and PNG up to 5 MB for %s',
      async (purpose) => {
        mockPrisma.upload.create.mockResolvedValue(
          storedUpload({ purpose, size: VERIFICATION_IDENTITY_MAX_SIZE })
        );

        const result = await service.uploadFile(
          'acc',
          {
            originalname: 'doc.pdf',
            mimetype: 'application/pdf',
            size: VERIFICATION_IDENTITY_MAX_SIZE,
            buffer: PDF_BYTES,
          },
          purpose
        );

        expect(result.purpose).toBe(purpose);
        expect(mockPrisma.upload.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ purpose }),
        });
      }
    );

    it('rejects an oversized verification document', async () => {
      await expect(
        service.uploadFile(
          'acc',
          {
            originalname: 'big.png',
            mimetype: 'image/png',
            size: VERIFICATION_IDENTITY_MAX_SIZE + 1,
            buffer: Buffer.alloc(10),
          },
          'VERIFICATION_IDENTITY'
        )
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a verification document with disallowed content', async () => {
      await expect(
        service.uploadFile(
          'acc',
          {
            originalname: 'doc.gif',
            mimetype: 'image/gif',
            size: 100,
            buffer: Buffer.from('GIF89a'),
          },
          'VERIFICATION_DIPLOMA'
        )
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findChecksumsByPurpose', () => {
    it('queries same-purpose checksums across every account and excludes the current upload', async () => {
      mockPrisma.upload.findMany.mockResolvedValue([]);

      await service.findChecksumsByPurpose(
        'VERIFICATION_IDENTITY',
        'current-id'
      );

      expect(mockPrisma.upload.findMany).toHaveBeenCalledWith({
        where: {
          purpose: 'VERIFICATION_IDENTITY',
          id: { not: 'current-id' },
          checksum: { not: null },
        },
        select: {
          id: true,
          accountId: true,
          checksum: true,
          purpose: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      });
    });

    it('does not select storage keys or original filenames', async () => {
      mockPrisma.upload.findMany.mockResolvedValue([]);

      await service.findChecksumsByPurpose('VERIFICATION_DIPLOMA', 'id');

      const args = mockPrisma.upload.findMany.mock.calls[0][0] as {
        select: Record<string, boolean>;
      };
      expect(args.select).not.toHaveProperty('storageKey');
      expect(args.select).not.toHaveProperty('originalName');
    });
  });
});
