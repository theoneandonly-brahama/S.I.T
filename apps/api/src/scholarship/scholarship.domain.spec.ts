import { describe, expect, it } from 'vitest';
import {
  assertCanPublishScholarship,
  normalizeScholarshipInput,
  normalizeScholarshipPatch,
  validateScholarshipExternalBoundary,
} from './scholarship.domain.js';

describe('scholarship domain', () => {
  it('normalizes internal scholarship', () => {
    const n = normalizeScholarshipInput({
      title: 'Grant',
      slug: 'Grant',
      description: 'd',
      eligibilityCriteria: 'e',
      isExternal: false,
    });
    expect(n.isExternal).toBe(false);
    expect(n.externalUrl).toBeNull();
  });

  it('requires externalUrl when external', () => {
    expect(() =>
      normalizeScholarshipInput({
        title: 'G',
        slug: 'g',
        description: 'd',
        eligibilityCriteria: 'e',
        isExternal: true,
      })
    ).toThrow(/externalUrl/);
  });

  it('rejects externalUrl for internal', () => {
    expect(() =>
      normalizeScholarshipInput({
        title: 'G',
        slug: 'g',
        description: 'd',
        eligibilityCriteria: 'e',
        isExternal: false,
        externalUrl: 'https://example.com',
      })
    ).toThrow(/externalUrl/);
  });

  it('validates boundary on patch merge', () => {
    expect(() => validateScholarshipExternalBoundary(true, null)).toThrow();
  });

  it('patch normalizes fields', () => {
    const p = normalizeScholarshipPatch({
      title: 'T2',
      slug: 't2',
      description: 'd',
      eligibilityCriteria: 'e',
      amount: '100',
      coverage: 'full',
      currency: 'TND',
      openingDate: '2026-01-01',
      closingDate: '2026-02-01',
      isExternal: true,
      externalUrl: 'https://e.com',
      organizationId: 'o1',
      defaultLocale: 'en',
      translations: [
        {
          locale: 'en',
          title: 'T2',
          description: 'd',
          eligibilityCriteria: 'e',
        },
      ],
    });
    expect(p.title).toBe('T2');
    expect(p.isExternal).toBe(true);
  });

  it('assertCanPublishScholarship rejects archived', () => {
    expect(() => assertCanPublishScholarship('ARCHIVED')).toThrow();
    expect(() => assertCanPublishScholarship('DRAFT')).not.toThrow();
  });
});
