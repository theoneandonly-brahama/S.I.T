import { describe, expect, it } from 'vitest';
import {
  assertCanPublishOffer,
  normalizeAlternanceOfferInput,
  normalizeAlternanceOfferPatch,
} from './alternance-offer.domain.js';

describe('alternance-offer domain', () => {
  it('normalizes valid input', () => {
    const n = normalizeAlternanceOfferInput({
      title: '  Java Intern  ',
      slug: 'Java Intern',
      description: ' Desc ',
      contractType: 'INTERNSHIP',
      startDate: '2026-10-01',
      endDate: '2027-01-01',
      skills: ['Java', ' Java '],
    });
    expect(n.slug).toBe('java-intern');
    expect(n.skills).toEqual(['Java']);
    expect(n.status).toBe('DRAFT');
  });

  it('rejects invalid dates', () => {
    expect(() =>
      normalizeAlternanceOfferInput({
        title: 'T',
        slug: 't',
        description: 'd',
        contractType: 'INTERNSHIP',
        startDate: '2027-01-01',
        endDate: '2026-01-01',
      })
    ).toThrow(/endDate/);
  });

  it('rejects archived publish', () => {
    expect(() => assertCanPublishOffer('ARCHIVED')).toThrow(/Archived/);
  });

  it('patch normalizes slug', () => {
    expect(normalizeAlternanceOfferPatch({ slug: ' New Slug ' }).slug).toBe(
      'new-slug'
    );
  });
});
