import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { PublicScholarshipController } from './public-scholarship.controller.js';

const row = {
  id: 's1',
  organizationId: 'o1',
  organization: { slug: 'org' },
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
  status: 'PUBLISHED',
  defaultLocale: 'fr',
  translations: [],
  publishedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
} as never;
const mockService = {
  listPublished: vi.fn(),
  findPublishedById: vi.fn(),
  findPublishedBySlug: vi.fn(),
};

describe('PublicScholarshipController', () => {
  let ctrl: PublicScholarshipController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new PublicScholarshipController(mockService as never);
  });
  it('list', async () => {
    mockService.listPublished.mockResolvedValue({ data: [row], total: 1 });
    const r = await ctrl.list({} as never);
    expect(r.data[0].organizationSlug).toBe('org');
    expect(r.data[0].isOpen).toBe(true);
  });
  it('findById', async () => {
    mockService.findPublishedById.mockResolvedValue(row);
    const r = await ctrl.findById('s1');
    expect(r.id).toBe('s1');
  });
  it('findById not found', async () => {
    mockService.findPublishedById.mockResolvedValue(null);
    await expect(ctrl.findById('s1')).rejects.toThrow(NotFoundException);
  });
  it('findBySlug', async () => {
    mockService.findPublishedBySlug.mockResolvedValue(row);
    const r = await ctrl.findBySlug('s');
    expect(r.id).toBe('s1');
  });
  it('findBySlug not found', async () => {
    mockService.findPublishedBySlug.mockResolvedValue(null);
    await expect(ctrl.findBySlug('s')).rejects.toThrow(NotFoundException);
  });
});
