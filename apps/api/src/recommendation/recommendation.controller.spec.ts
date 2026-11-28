import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RecommendationController } from './recommendation.controller.js';

const mockService = { recommendPrograms: vi.fn() };
const user = { sub: 'u1', email: 'a@b.com', role: 'STUDENT' } as never;

describe('RecommendationController', () => {
  let ctrl: RecommendationController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new RecommendationController(mockService as never);
  });
  it('maps recommendations', async () => {
    mockService.recommendPrograms.mockResolvedValue({
      generatedAt: new Date('2026-01-01T00:00:00Z'),
      data: [
        {
          score: 1,
          reasons: ['r'],
          incompleteProfile: false,
          program: {
            id: 'p1',
            organizationId: 'o1',
            organization: { slug: 'org' },
            title: 'T',
            slug: 'p',
            description: 'D',
            field: 'F',
            level: 'L',
            degree: 'Dg',
            eligibilityCriteria: 'E',
            teachingLanguage: 'EN',
            defaultLocale: 'en',
            translations: [
              {
                locale: 'en',
                title: 'T',
                description: 'D',
                field: 'F',
                level: 'L',
                degree: 'Dg',
                eligibilityCriteria: 'E',
              },
            ],
            tuitionFeeAmount: { toString: () => '100' },
            tuitionFeeCurrency: 'TND',
            applicationDeadline: new Date('2027-01-01'),
            status: 'PUBLISHED',
            publishedAt: new Date(),
          },
        },
      ],
    });
    const r = await ctrl.recommendPrograms(user, {} as never);
    expect(r.data[0].program.organizationSlug).toBe('org');
    expect(r.data[0].program.tuitionFeeAmount).toBe('100');
    expect(r.data[0].program.isOpen).toBe(true);
  });
  it('handles null tuition and default limit', async () => {
    mockService.recommendPrograms.mockResolvedValue({
      generatedAt: new Date('2026-01-01T00:00:00Z'),
      data: [
        {
          score: 0,
          reasons: [],
          incompleteProfile: true,
          program: {
            id: 'p1',
            organizationId: 'o1',
            organization: { slug: 'org' },
            title: 'T',
            slug: 'p',
            description: null,
            field: 'F',
            level: 'L',
            degree: 'Dg',
            eligibilityCriteria: 'E',
            teachingLanguage: null,
            defaultLocale: 'fr',
            translations: [],
            tuitionFeeAmount: null,
            tuitionFeeCurrency: null,
            applicationDeadline: new Date('2020-01-01'),
            status: 'PUBLISHED',
            publishedAt: null,
          },
        },
      ],
    });
    const r = await ctrl.recommendPrograms(user, { limit: 5 } as never);
    expect(r.data[0].program.tuitionFeeAmount).toBeNull();
    expect(r.data[0].program.isOpen).toBe(false);
  });
});
