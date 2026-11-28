import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OrganizationService } from './organization.service.js';

const prisma = {
  organization: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
  },
  organizationTranslation: {
    upsert: vi.fn(),
  },
  $transaction: vi.fn(),
};

const uploads = {
  findOwnedByIds: vi.fn(),
};

const audit = {
  actorRefFor: vi.fn(),
  recordOrganization: vi.fn(),
};

const service = new OrganizationService(
  prisma as never,
  uploads as never,
  audit as never
);

beforeEach(() => {
  vi.resetAllMocks();
  prisma.$transaction.mockImplementation(
    async (cb: (tx: typeof prisma) => unknown) => cb(prisma)
  );
  audit.actorRefFor.mockResolvedValue('actor-ref-1');
  audit.recordOrganization.mockResolvedValue({ id: 'audit-1' });
  prisma.organization.create.mockResolvedValue({
    id: 'org-1',
    slug: 'university-of-tunis',
    status: 'DRAFT',
    defaultLocale: 'fr',
    translations: [],
  });
  prisma.organization.update.mockResolvedValue({
    id: 'org-1',
    status: 'DRAFT',
    defaultLocale: 'fr',
    translations: [],
  });
  prisma.organization.findUnique.mockResolvedValue({
    id: 'org-1',
    status: 'DRAFT',
    name: 'Org',
    description: null,
    defaultLocale: 'fr',
    translations: [],
  });
  prisma.organizationTranslation.upsert.mockResolvedValue({});
  uploads.findOwnedByIds.mockResolvedValue([]);
});

describe('OrganizationService', () => {
  it('creates a draft organization with normalized fields', async () => {
    await service.create('account-1', {
      name: '  University of Tunis  ',
      slug: 'University of Tunis',
      description: '  Public  ',
      contactEmail: 'Contact@Example.com',
      websiteUrl: 'https://example.com',
      location: ' Tunis ',
      accreditations: ['AACSB', ' AACSB '],
    });

    expect(prisma.organization.create).toHaveBeenCalledWith({
      data: {
        name: 'University of Tunis',
        slug: 'university-of-tunis',
        description: 'Public',
        contactEmail: 'contact@example.com',
        websiteUrl: 'https://example.com/',
        location: 'Tunis',
        accreditations: ['AACSB'],
        organizationType: 'UNIVERSITY',
        defaultLocale: 'fr',
        status: 'DRAFT',
        logoUploadId: null,
        createdByAccountId: 'account-1',
        publishedAt: null,
        translations: {
          create: [
            {
              locale: 'fr',
              name: 'University of Tunis',
              description: 'Public',
            },
          ],
        },
      },
      include: { translations: true },
    });
  });

  it('rejects invalid domain input as BadRequestException', async () => {
    await expect(
      service.create('account-1', { name: ' ', slug: 'org' })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.organization.create).not.toHaveBeenCalled();
  });

  it('rejects a logo upload that is not owned', async () => {
    uploads.findOwnedByIds.mockResolvedValue([]);

    await expect(
      service.create('account-1', {
        name: 'Org',
        slug: 'org',
        logoUploadId: 'upload-1',
      })
    ).rejects.toThrow('logoUploadId must reference an owned upload.');
  });

  it('rejects a logo upload with the wrong purpose', async () => {
    uploads.findOwnedByIds.mockResolvedValue([
      {
        id: 'upload-1',
        accountId: 'account-1',
        mimeType: 'image/png',
        size: 10,
        checksum: null,
        purpose: 'PROFILE_PHOTO',
        createdAt: new Date(),
      },
    ]);

    await expect(
      service.create('account-1', {
        name: 'Org',
        slug: 'org',
        logoUploadId: 'upload-1',
      })
    ).rejects.toThrow(
      'logoUploadId must reference an ORGANIZATION_LOGO upload.'
    );
  });

  it('maps Prisma unique conflicts to ConflictException', async () => {
    prisma.organization.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique conflict', {
        code: 'P2002',
        clientVersion: 'test',
      } as never)
    );

    await expect(
      service.create('account-1', { name: 'Org', slug: 'org' })
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates an organization with normalized patch fields', async () => {
    prisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      status: 'DRAFT',
    });
    prisma.organization.update.mockResolvedValue({
      id: 'org-1',
      slug: 'new-slug',
    });

    await service.update('org-1', 'account-1', {
      name: ' New Name ',
      slug: 'New Slug',
      description: null,
    });

    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      data: { name: 'New Name', slug: 'new-slug', description: null },
      include: { translations: true },
    });
  });

  it('publishes and archives organizations', async () => {
    prisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      status: 'ARCHIVED',
    });
    prisma.organization.update.mockResolvedValue({
      id: 'org-1',
      status: 'PUBLISHED',
    });

    await service.publish('org-1', 'actor-1');
    expect(prisma.organization.update).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      data: { status: 'PUBLISHED', publishedAt: expect.any(Date) },
      include: { translations: true },
    });

    prisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      status: 'PUBLISHED',
      name: 'Org',
      description: null,
      defaultLocale: 'fr',
      translations: [],
    });
    prisma.organization.update.mockResolvedValue({
      id: 'org-1',
      status: 'ARCHIVED',
      defaultLocale: 'fr',
      translations: [],
    });
    await service.archive('org-1', 'actor-1');
    expect(prisma.organization.update).toHaveBeenLastCalledWith({
      where: { id: 'org-1' },
      data: { status: 'ARCHIVED' },
      include: { translations: true },
    });
  });

  it('finds only published organizations by slug', async () => {
    prisma.organization.findFirst.mockResolvedValue({
      id: 'org-1',
      status: 'PUBLISHED',
    });
    await service.findPublishedBySlug('my-org');
    expect(prisma.organization.findFirst).toHaveBeenCalledWith({
      where: { slug: 'my-org', status: 'PUBLISHED' },
      include: { translations: true },
    });
  });
});
