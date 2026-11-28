import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { AlternanceOfferController } from './alternance-offer.controller.js';

const row = {
  id: 'a1',
  organizationId: 'o1',
  slug: 'a',
  title: 'T',
  description: 'D',
  contractType: 'APPRENTICESHIP',
  startDate: new Date(),
  endDate: null,
  location: 'Tunis',
  skills: [],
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
  listByOrganization: vi.fn(),
  findById: vi.fn(),
  update: vi.fn(),
  publish: vi.fn(),
  archive: vi.fn(),
};
const mockOrgAuth = { assertCan: vi.fn().mockResolvedValue(undefined) };
const user = {
  sub: 'u1',
  email: 'a@b.com',
  role: 'UNIVERSITY_EMPLOYEE',
} as never;

describe('AlternanceOfferController', () => {
  let ctrl: AlternanceOfferController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new AlternanceOfferController(
      mockService as never,
      mockOrgAuth as never
    );
  });
  it('create', async () => {
    mockService.create.mockResolvedValue(row);
    expect((await ctrl.create(user, 'o1', {} as never)).id).toBe('a1');
  });
  it('list', async () => {
    mockService.listByOrganization.mockResolvedValue({ data: [row], total: 1 });
    expect((await ctrl.list(user, 'o1', {} as never)).total).toBe(1);
  });
  it('findById', async () => {
    mockService.findById.mockResolvedValue(row);
    expect((await ctrl.findById(user, 'o1', 'a1')).id).toBe('a1');
  });
  it('findById not found', async () => {
    mockService.findById.mockResolvedValue(null);
    await expect(ctrl.findById(user, 'o1', 'a1')).rejects.toThrow(
      NotFoundException
    );
  });
  it('update', async () => {
    mockService.update.mockResolvedValue(row);
    expect((await ctrl.update(user, 'o1', 'a1', {} as never)).id).toBe('a1');
  });
  it('publish', async () => {
    mockService.publish.mockResolvedValue(row);
    expect((await ctrl.publish(user, 'o1', 'a1')).id).toBe('a1');
  });
  it('archive', async () => {
    mockService.archive.mockResolvedValue(row);
    expect((await ctrl.archive(user, 'o1', 'a1')).id).toBe('a1');
  });
});
