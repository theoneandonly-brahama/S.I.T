import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RecommendationService } from './recommendation.service.js';

const mockPrisma = {
  profile: { findUnique: vi.fn() },
  program: { findMany: vi.fn() },
};

const prog = (id: string, deadline: string, fee: unknown = null) => ({
  id,
  organizationId: 'o1',
  title: 'T',
  slug: id,
  description: 'd',
  field: 'F',
  level: 'L',
  degree: 'D',
  eligibilityCriteria: 'E',
  teachingLanguage: 'EN',
  defaultLocale: 'en',
  status: 'PUBLISHED',
  publishedAt: new Date('2026-01-01'),
  applicationDeadline: new Date(deadline),
  tuitionFeeAmount: fee,
  tuitionFeeCurrency: 'TND',
  translations: [],
  organization: { slug: 'org' },
});

describe('RecommendationService', () => {
  let service: RecommendationService;
  beforeEach(() => {
    vi.clearAllMocks();
    service = new RecommendationService(mockPrisma as never);
  });

  it('returns scored recommendations', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({
      nationality: 'TN',
      studyLevel: 'Bachelor',
      maxBudgetTnd: 1000,
      interests: ['AI'],
      skills: [],
    });
    mockPrisma.program.findMany.mockResolvedValue([
      prog('p1', '2027-01-01', 500),
      prog('p2', '2027-02-01', null),
    ]);
    const r = await service.recommendPrograms('u1', 10);
    expect(r.data.length).toBeGreaterThan(0);
    expect(r.generatedAt).toBeInstanceOf(Date);
  });

  it('handles missing profile', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue(null);
    mockPrisma.program.findMany.mockResolvedValue([prog('p1', '2027-01-01')]);
    const r = await service.recommendPrograms('u1', 10);
    expect(r.data.length).toBeGreaterThan(0);
    expect(r.data[0].program.tuitionFeeAmount).toBeNull();
  });
});
