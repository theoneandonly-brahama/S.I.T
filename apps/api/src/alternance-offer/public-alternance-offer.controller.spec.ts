import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { PublicAlternanceOfferController } from './public-alternance-offer.controller.js';

const row = {
  id: 'a1',
  organizationId: 'o1',
  organization: { slug: 'org' },
  slug: 'a',
  title: 'T',
  description: 'D',
  contractType: 'APPRENTICESHIP',
  startDate: new Date(),
  endDate: null,
  location: 'Tunis',
  skills: [],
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
  findPublishedByOrganizationAndSlug: vi.fn(),
};

describe('PublicAlternanceOfferController', () => {
  let ctrl: PublicAlternanceOfferController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new PublicAlternanceOfferController(mockService as never);
  });
  it('list', async () => {
    mockService.listPublished.mockResolvedValue({ data: [row], total: 1 });
    const r = await ctrl.list({} as never);
    expect(r.data[0].isOpen).toBe(true);
  });
  it('findById', async () => {
    mockService.findPublishedById.mockResolvedValue(row);
    expect((await ctrl.findById('a1')).id).toBe('a1');
  });
  it('findById not found', async () => {
    mockService.findPublishedById.mockResolvedValue(null);
    await expect(ctrl.findById('a1')).rejects.toThrow(NotFoundException);
  });
  it('findBySlug', async () => {
    mockService.findPublishedByOrganizationAndSlug.mockResolvedValue(row);
    expect((await ctrl.findBySlug('org', 'a')).id).toBe('a1');
  });
  it('findBySlug not found', async () => {
    mockService.findPublishedByOrganizationAndSlug.mockResolvedValue(null);
    await expect(ctrl.findBySlug('org', 'a')).rejects.toThrow(
      NotFoundException
    );
  });
});
