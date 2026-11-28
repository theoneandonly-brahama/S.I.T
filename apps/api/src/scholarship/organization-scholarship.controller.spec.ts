import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { OrganizationScholarshipController } from './organization-scholarship.controller.js';

const row = {
  id: 's1',
  organizationId: 'o1',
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
const mockOrgAuth = { assertCan: vi.fn().mockResolvedValue(undefined) };
const user = {
  sub: 'u1',
  email: 'a@b.com',
  role: 'UNIVERSITY_EMPLOYEE',
} as never;

describe('OrganizationScholarshipController', () => {
  let ctrl: OrganizationScholarshipController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new OrganizationScholarshipController(
      mockService as never,
      mockOrgAuth as never
    );
  });
  it('create', async () => {
    mockService.create.mockResolvedValue(row);
    const r = await ctrl.create(user, 'o1', {} as never);
    expect(mockOrgAuth.assertCan).toHaveBeenCalled();
    expect(r.id).toBe('s1');
  });
  it('list', async () => {
    mockService.list.mockResolvedValue({ data: [row], total: 1 });
    const r = await ctrl.list(user, 'o1', {} as never);
    expect(r.total).toBe(1);
  });
  it('findById', async () => {
    mockService.findById.mockResolvedValue(row);
    const r = await ctrl.findById(user, 'o1', 's1');
    expect(r.id).toBe('s1');
  });
  it('findById not found', async () => {
    mockService.findById.mockResolvedValue(null);
    await expect(ctrl.findById(user, 'o1', 's1')).rejects.toThrow(
      NotFoundException
    );
  });
  it('update', async () => {
    mockService.update.mockResolvedValue(row);
    const r = await ctrl.update(user, 'o1', 's1', {} as never);
    expect(r.id).toBe('s1');
  });
  it('publish', async () => {
    mockService.publish.mockResolvedValue(row);
    const r = await ctrl.publish(user, 'o1', 's1');
    expect(r.id).toBe('s1');
  });
  it('archive', async () => {
    mockService.archive.mockResolvedValue(row);
    const r = await ctrl.archive(user, 'o1', 's1');
    expect(r.id).toBe('s1');
  });
});
