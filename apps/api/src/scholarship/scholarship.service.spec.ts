import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ScholarshipService } from './scholarship.service.js';

const tx = {
  organization: { findUnique: vi.fn() },
  scholarship: { create: vi.fn(), update: vi.fn() },
  scholarshipTranslation: { upsert: vi.fn() },
};

const mockPrisma = {
  $transaction: vi.fn(async (arg: unknown) =>
    typeof arg === 'function'
      ? (arg as (t: typeof tx) => unknown)(tx)
      : Promise.all(arg as Promise<unknown>[])
  ),
  scholarship: {
    findMany: vi.fn(),
    count: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
};

const mockAudit = {
  actorRefFor: vi.fn().mockResolvedValue('actor-ref'),
  recordScholarship: vi.fn().mockResolvedValue(undefined),
};

const baseInput = {
  title: 'Scholarship One',
  slug: 'scholarship-one',
  description: 'Desc',
  eligibilityCriteria: 'Criteria',
  isExternal: true,
  externalUrl: 'https://example.com/s',
};

const row = {
  id: 's1',
  organizationId: null,
  slug: 'scholarship-one',
  title: 'Scholarship One',
  description: 'Desc',
  eligibilityCriteria: 'Criteria',
  amount: null,
  coverage: null,
  currency: null,
  openingDate: null,
  closingDate: null,
  isExternal: true,
  externalUrl: 'https://example.com/s',
  status: 'DRAFT',
  defaultLocale: 'fr',
  translations: [],
};

describe('ScholarshipService', () => {
  let service: ScholarshipService;
  beforeEach(() => {
    vi.clearAllMocks();
    service = new ScholarshipService(mockPrisma as never, mockAudit as never);
  });

  it('creates scholarship', async () => {
    tx.scholarship.create.mockResolvedValue(row);
    const r = await service.create('u1', baseInput);
    expect(r.id).toBe('s1');
    expect(mockAudit.recordScholarship).toHaveBeenCalled();
  });

  it('create rejects bad organization', async () => {
    tx.organization.findUnique.mockResolvedValue(null);
    await expect(
      service.create('u1', { ...baseInput, organizationId: 'org1' })
    ).rejects.toThrow(BadRequestException);
  });

  it('create maps P2002 to conflict', async () => {
    tx.scholarship.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      })
    );
    await expect(service.create('u1', baseInput)).rejects.toThrow(
      ConflictException
    );
  });

  it('create rejects invalid input', async () => {
    await expect(service.create('u1', {})).rejects.toThrow(BadRequestException);
  });

  it('list returns data and total', async () => {
    mockPrisma.scholarship.findMany.mockResolvedValue([row]);
    mockPrisma.scholarship.count.mockResolvedValue(1);
    const r = await service.list({
      limit: 10,
      offset: 0,
      organizationId: 'org1',
    });
    expect(r.total).toBe(1);
  });

  it('findById scopes by organization', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue({
      ...row,
      organizationId: 'org2',
    });
    const r = await service.findById('s1', 'org1');
    expect(r).toBeNull();
  });

  it('update returns not found', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue(null);
    await expect(service.update('s1', 'u1', { title: 'X' })).rejects.toThrow(
      NotFoundException
    );
  });

  it('update no-op returns before', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue(row);
    const r = await service.update('s1', 'u1', {});
    expect(r).toBe(row);
  });

  it('update applies patch and translations', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue(row);
    tx.scholarshipTranslation.upsert.mockResolvedValue({});
    tx.scholarship.update.mockResolvedValue({ ...row, title: 'New' });
    const r = await service.update('s1', 'u1', {
      title: 'New',
      translations: [
        {
          locale: 'en',
          title: 'New',
          description: 'Desc',
          eligibilityCriteria: 'Criteria',
        },
      ],
    });
    expect(r.title).toBe('New');
    expect(tx.scholarshipTranslation.upsert).toHaveBeenCalled();
  });

  it('publish rejects archived/domain errors', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue({
      ...row,
      status: 'ARCHIVED',
    });
    await expect(service.publish('s1', 'u1')).rejects.toThrow(
      BadRequestException
    );
  });

  it('publish updates status', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue(row);
    tx.scholarship.update.mockResolvedValue({ ...row, status: 'PUBLISHED' });
    const r = await service.publish('s1', 'u1');
    expect(r.status).toBe('PUBLISHED');
  });

  it('archive updates status', async () => {
    mockPrisma.scholarship.findUnique.mockResolvedValue(row);
    tx.scholarship.update.mockResolvedValue({ ...row, status: 'ARCHIVED' });
    const r = await service.archive('s1', 'u1');
    expect(r.status).toBe('ARCHIVED');
  });

  it('listPublished returns data', async () => {
    mockPrisma.scholarship.findMany.mockResolvedValue([row]);
    mockPrisma.scholarship.count.mockResolvedValue(1);
    const r = await service.listPublished({ limit: 10, offset: 0 });
    expect(r.total).toBe(1);
  });

  it('findPublishedBySlug queries', async () => {
    mockPrisma.scholarship.findFirst.mockResolvedValue(row);
    const r = await service.findPublishedBySlug('scholarship-one');
    expect(r?.id).toBe('s1');
  });

  it('findPublishedById queries', async () => {
    mockPrisma.scholarship.findFirst.mockResolvedValue(row);
    const r = await service.findPublishedById('s1');
    expect(r?.id).toBe('s1');
  });
});
