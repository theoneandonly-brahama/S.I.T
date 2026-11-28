import { describe, expect, it } from 'vitest';
import {
  normalizeScholarshipInput,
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
});
