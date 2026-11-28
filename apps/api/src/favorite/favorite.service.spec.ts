import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FavoriteService } from './favorite.service.js';

const tx = {
  favorite: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  program: { findUnique: vi.fn() },
  organization: { findUnique: vi.fn() },
  alternanceOffer: { findUnique: vi.fn() },
  scholarship: { findUnique: vi.fn() },
};

const mockPrisma = {
  $transaction: vi.fn(async (arg: unknown) =>
    typeof arg === 'function'
      ? (arg as (t: typeof tx) => unknown)(tx)
      : Promise.all(arg as Promise<unknown>[])
  ),
  favorite: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    count: vi.fn(),
    update: vi.fn(),
  },
  program: { findUnique: vi.fn() },
  organization: { findUnique: vi.fn() },
  alternanceOffer: { findUnique: vi.fn() },
  scholarship: { findUnique: vi.fn() },
};

describe('FavoriteService', () => {
  let service: FavoriteService;
  beforeEach(() => {
    vi.clearAllMocks();
    service = new FavoriteService(mockPrisma as never);
  });

  it('rejects invalid target', async () => {
    await expect(
      service.add('u1', { targetType: 'BAD', targetId: 'x' })
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects non-visible target', async () => {
    tx.program.findUnique.mockResolvedValue(null);
    await expect(
      service.add('u1', { targetType: 'PROGRAM', targetId: 'p1' })
    ).rejects.toThrow(NotFoundException);
  });

  it('creates favorite when not existing', async () => {
    tx.program.findUnique.mockResolvedValue({
      status: 'PUBLISHED',
      organization: { status: 'PUBLISHED' },
    });
    tx.favorite.findUnique.mockResolvedValue(null);
    tx.favorite.create.mockResolvedValue({
      id: 'f1',
      targetType: 'PROGRAM',
      targetId: 'p1',
    });
    const r = await service.add('u1', {
      targetType: 'PROGRAM',
      targetId: 'p1',
    });
    expect(r.id).toBe('f1');
    expect(tx.favorite.create).toHaveBeenCalled();
  });

  it('restores soft-deleted favorite', async () => {
    tx.organization.findUnique.mockResolvedValue({ status: 'PUBLISHED' });
    tx.favorite.findUnique.mockResolvedValue({
      id: 'f1',
      deletedAt: new Date(),
    });
    tx.favorite.update.mockResolvedValue({ id: 'f1', deletedAt: null });
    const r = await service.add('u1', {
      targetType: 'ORGANIZATION',
      targetId: 'o1',
    });
    expect(tx.favorite.update).toHaveBeenCalled();
    expect(r.deletedAt).toBeNull();
  });

  it('returns existing active favorite', async () => {
    tx.scholarship.findUnique.mockResolvedValue({ status: 'PUBLISHED' });
    const existing = { id: 'f1', deletedAt: null };
    tx.favorite.findUnique.mockResolvedValue(existing);
    const r = await service.add('u1', {
      targetType: 'SCHOLARSHIP',
      targetId: 's1',
    });
    expect(r).toBe(existing);
  });

  it('remove throws when not found', async () => {
    mockPrisma.favorite.findFirst.mockResolvedValue(null);
    await expect(service.remove('u1', 'f1')).rejects.toThrow(NotFoundException);
  });

  it('remove returns already deleted', async () => {
    const row = { id: 'f1', deletedAt: new Date() };
    mockPrisma.favorite.findFirst.mockResolvedValue(row);
    const r = await service.remove('u1', 'f1');
    expect(r).toBe(row);
  });

  it('remove soft-deletes active favorite', async () => {
    mockPrisma.favorite.findFirst.mockResolvedValue({
      id: 'f1',
      deletedAt: null,
    });
    mockPrisma.favorite.update.mockResolvedValue({
      id: 'f1',
      deletedAt: new Date(),
    });
    await service.remove('u1', 'f1');
    expect(mockPrisma.favorite.update).toHaveBeenCalled();
  });

  it('list returns data and total', async () => {
    mockPrisma.favorite.findMany.mockResolvedValue([{ id: 'f1' }]);
    mockPrisma.favorite.count.mockResolvedValue(1);
    const r = await service.list('u1', { limit: 10, offset: 0 });
    expect(r.total).toBe(1);
    expect(r.data).toHaveLength(1);
  });

  it('delta validates since', async () => {
    await expect(service.delta('u1', 'bad-date')).rejects.toThrow(
      BadRequestException
    );
  });

  it('delta returns nextSince from last row', async () => {
    const d = new Date('2026-01-01T00:00:00Z');
    mockPrisma.favorite.findMany.mockResolvedValue([
      { id: 'f1', updatedAt: d },
    ]);
    const r = await service.delta('u1', undefined);
    expect(r.nextSince).toBe(d.toISOString());
  });

  it('resolve returns empty for no ids', async () => {
    const r = await service.resolve('u1', []);
    expect(r.data).toEqual([]);
  });

  it('resolve maps targets', async () => {
    mockPrisma.favorite.findMany.mockResolvedValue([
      { id: 'f1', targetType: 'PROGRAM', targetId: 'p1' },
      { id: 'f2', targetType: 'ORGANIZATION', targetId: 'o1' },
      { id: 'f3', targetType: 'ALTERNANCE_OFFER', targetId: 'a1' },
      { id: 'f4', targetType: 'SCHOLARSHIP', targetId: 's1' },
    ]);
    mockPrisma.program.findUnique.mockResolvedValue({
      title: 'P',
      slug: 'p',
      status: 'PUBLISHED',
      organization: { slug: 'org', status: 'PUBLISHED' },
    });
    mockPrisma.organization.findUnique.mockResolvedValue({
      name: 'O',
      slug: 'o',
      status: 'PUBLISHED',
    });
    mockPrisma.alternanceOffer.findUnique.mockResolvedValue({
      title: 'A',
      slug: 'a',
      status: 'PUBLISHED',
      organization: { slug: 'org' },
    });
    mockPrisma.scholarship.findUnique.mockResolvedValue({
      title: 'S',
      slug: 's',
      status: 'PUBLISHED',
    });
    const r = await service.resolve('u1', ['f1', 'f2', 'f3', 'f4']);
    expect(r.data[0].available).toBe(true);
    expect(r.data[1].href).toBe('/organizations/o');
    expect(r.data[2].href).toBe('/organizations/org/offers/a');
    expect(r.data[3].href).toBe('/scholarships/s');
  });

  it('resolve marks unavailable targets', async () => {
    mockPrisma.favorite.findMany.mockResolvedValue([
      { id: 'f1', targetType: 'PROGRAM', targetId: 'p1' },
    ]);
    mockPrisma.program.findUnique.mockResolvedValue({
      title: 'P',
      slug: 'p',
      status: 'DRAFT',
      organization: { slug: 'org', status: 'PUBLISHED' },
    });
    const r = await service.resolve('u1', ['f1']);
    expect(r.data[0].available).toBe(false);
  });
});
