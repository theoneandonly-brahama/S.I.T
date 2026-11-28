import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ScholarshipController } from './scholarship.controller.js';

const row = {
  id: 's1',
  organizationId: null,
  slug: 's',
  title: 'T',
  description: 'D',
  eligibilityCriteria: 'E',
  amount: null,
  coverage: null,
  currency: null,
  openingDate: null,
  closingDate: null,
  isExternal: true,
  externalUrl: 'https://e.com',
  status: 'DRAFT',
  defaultLocale: 'fr',
  translations: [],
  createdByAccountId: 'u1',
  publishedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
} as never;
const mockService = {
  create: vi.fn(),
  list: vi.fn(),
  findById: vi.fn(),
  update: vi.fn(),
  publish: vi.fn(),
  archive: vi.fn(),
};
const user = { sub: 'u1', email: 'a@b.com', role: 'PLATFORM_STAFF' } as never;

describe('ScholarshipController', () => {
  let ctrl: ScholarshipController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new ScholarshipController(mockService as never);
  });
  it('create', async () => {
    mockService.create.mockResolvedValue(row);
    const r = await ctrl.create(user, {} as never);
    expect(r.id).toBe('s1');
  });
  it('list defaults', async () => {
    mockService.list.mockResolvedValue({ data: [row], total: 1 });
    const r = await ctrl.list({} as never);
    expect(r.limit).toBe(20);
  });
  it('findById', async () => {
    mockService.findById.mockResolvedValue(row);
    const r = await ctrl.findById('s1');
    expect(r.id).toBe('s1');
  });
  it('findById not found', async () => {
    mockService.findById.mockResolvedValue(null);
    await expect(ctrl.findById('s1')).rejects.toThrow(NotFoundException);
  });
  it('update', async () => {
    mockService.update.mockResolvedValue(row);
    const r = await ctrl.update(user, 's1', {} as never);
    expect(r.id).toBe('s1');
  });
  it('publish', async () => {
    mockService.publish.mockResolvedValue(row);
    const r = await ctrl.publish(user, 's1');
    expect(r.id).toBe('s1');
  });
  it('archive', async () => {
    mockService.archive.mockResolvedValue(row);
    const r = await ctrl.archive(user, 's1');
    expect(r.id).toBe('s1');
  });
});
