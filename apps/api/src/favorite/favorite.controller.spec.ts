import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FavoriteController } from './favorite.controller.js';

const mockService = {
  add: vi.fn(),
  list: vi.fn(),
  delta: vi.fn(),
  resolve: vi.fn(),
  remove: vi.fn(),
};

const user = { sub: 'u1', email: 'a@b.com', role: 'STUDENT' } as never;
const fav = {
  id: 'f1',
  accountId: 'u1',
  targetType: 'PROGRAM',
  targetId: 'p1',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
} as never;

describe('FavoriteController', () => {
  let ctrl: FavoriteController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new FavoriteController(
      mockService as unknown as ConstructorParameters<
        typeof FavoriteController
      >[0]
    );
  });

  it('add', async () => {
    mockService.add.mockResolvedValue(fav);
    const r = await ctrl.add(user, {
      targetType: 'PROGRAM',
      targetId: 'p1',
    } as never);
    expect(r.id).toBe('f1');
  });
  it('list defaults', async () => {
    mockService.list.mockResolvedValue({ data: [fav], total: 1 });
    const r = await ctrl.list(user as never, {} as never);
    expect(r.limit).toBe(20);
  });
  it('list with query', async () => {
    mockService.list.mockResolvedValue({ data: [fav], total: 1 });
    const r = await ctrl.list(user as never, { limit: 5, offset: 2 } as never);
    expect(r.limit).toBe(5);
    expect(r.offset).toBe(2);
  });
  it('delta', async () => {
    mockService.delta.mockResolvedValue({
      data: [fav],
      nextSince: '2026-01-01T00:00:00.000Z',
    });
    const r = await ctrl.delta(user, '2026-01-01T00:00:00.000Z');
    expect(r.nextSince).toContain('2026');
  });
  it('resolve', async () => {
    mockService.resolve.mockResolvedValue({ data: [] });
    await ctrl.resolve(user as never, { ids: ['f1'] } as never);
    expect(mockService.resolve).toHaveBeenCalledWith('u1', ['f1']);
  });
  it('resolve defaults ids', async () => {
    mockService.resolve.mockResolvedValue({ data: [] });
    await ctrl.resolve(user as never, {} as never);
    expect(mockService.resolve).toHaveBeenCalledWith('u1', []);
  });
  it('remove', async () => {
    mockService.remove.mockResolvedValue(fav);
    const r = await ctrl.remove(user, 'f1');
    expect(r.id).toBe('f1');
  });
});
