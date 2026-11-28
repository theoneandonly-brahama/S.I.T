import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { SessionService } from './session.service.js';

const mockPrisma = {
  session: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
  },
};

describe('SessionService', () => {
  let service: SessionService;
  beforeEach(() => {
    vi.clearAllMocks();
    service = new SessionService(mockPrisma as never);
  });

  it('create', async () => {
    mockPrisma.session.create.mockResolvedValue({ id: 's1' });
    const r = await service.create('a1', 'h', new Date());
    expect(r.id).toBe('s1');
  });
  it('findByRefreshTokenHash', async () => {
    mockPrisma.session.findUnique.mockResolvedValue({ id: 's1' });
    const r = await service.findByRefreshTokenHash('h');
    expect(r?.id).toBe('s1');
  });
  it('revoke throws when missing', async () => {
    mockPrisma.session.findUnique.mockResolvedValue(null);
    await expect(service.revoke('s1')).rejects.toThrow(NotFoundException);
  });
  it('revoke updates', async () => {
    mockPrisma.session.findUnique.mockResolvedValue({ id: 's1' });
    mockPrisma.session.update.mockResolvedValue({
      id: 's1',
      revokedAt: new Date(),
    });
    const r = await service.revoke('s1');
    expect(r.id).toBe('s1');
  });
  it('revokeAllForAccount', async () => {
    mockPrisma.session.updateMany.mockResolvedValue({ count: 2 });
    await service.revokeAllForAccount('a1');
    expect(mockPrisma.session.updateMany).toHaveBeenCalled();
  });
  it('findActiveByAccount', async () => {
    mockPrisma.session.findMany.mockResolvedValue([]);
    await service.findActiveByAccount('a1');
    expect(mockPrisma.session.findMany).toHaveBeenCalled();
  });
});
