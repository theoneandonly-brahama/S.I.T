import { describe, it, expect } from 'vitest';
import {
  assertCanPublish,
  normalizeOrganizationInput,
  normalizeOrganizationPatch,
  normalizeSlug,
  OrganizationDomainError,
} from './organization.domain.js';

describe('organization domain', () => {
  it('normalizes a valid organization input', () => {
    expect(
      normalizeOrganizationInput({
        name: '  University of Tunis  ',
        slug: ' University of Tunis ',
        description: '  A public university.  ',
        contactEmail: 'Contact@Example.COM',
        websiteUrl: 'https://example.com/path',
        location: ' Tunis ',
        accreditations: [' AACSB ', 'EQUIS', 'AACSB'],
        status: 'DRAFT',
      })
    ).toEqual({
      name: 'University of Tunis',
      slug: 'university-of-tunis',
      description: 'A public university.',
      contactEmail: 'contact@example.com',
      websiteUrl: 'https://example.com/path',
      location: 'Tunis',
      accreditations: ['AACSB', 'EQUIS'],
      organizationType: 'UNIVERSITY',
      defaultLocale: 'fr',
      translations: [
        {
          locale: 'fr',
          name: 'University of Tunis',
          description: 'A public university.',
        },
      ],
      status: 'DRAFT',
    });
  });

  it('normalizes slug accents and invalid separators', () => {
    expect(normalizeSlug('  École Polytechnique de Tunis  ')).toBe(
      'ecole-polytechnique-de-tunis'
    );
  });

  it('rejects an empty name', () => {
    expect(() =>
      normalizeOrganizationInput({ name: '  ', slug: 'org' })
    ).toThrow(OrganizationDomainError);
  });

  it('rejects a slug that normalizes to empty', () => {
    expect(() =>
      normalizeOrganizationInput({ name: 'Org', slug: '---' })
    ).toThrow('slug must contain letters or numbers.');
  });

  it('rejects invalid website URL protocol', () => {
    expect(() =>
      normalizeOrganizationInput({
        name: 'Org',
        slug: 'org',
        websiteUrl: 'javascript:alert(1)',
      })
    ).toThrow('websiteUrl must use http or https.');
  });

  it('rejects invalid contact email', () => {
    expect(() =>
      normalizeOrganizationInput({
        name: 'Org',
        slug: 'org',
        contactEmail: 'not-an-email',
      })
    ).toThrow('contactEmail must be a valid email.');
  });

  it('rejects empty accreditation entries', () => {
    expect(() =>
      normalizeOrganizationInput({
        name: 'Org',
        slug: 'org',
        accreditations: ['OK', '  '],
      })
    ).toThrow('accreditations[1] must not be empty.');
  });

  it('allows publishing draft and archived organizations', () => {
    expect(() => assertCanPublish('DRAFT')).not.toThrow();
    expect(() => assertCanPublish('ARCHIVED')).not.toThrow();
  });

  it('normalizes organization patches and clears nullable fields', () => {
    expect(
      normalizeOrganizationPatch({
        name: '  New Name ',
        slug: 'New Name',
        description: null,
        contactEmail: 'A@B.COM',
        websiteUrl: 'https://example.com',
        location: '',
        accreditations: [' X ', 'X'],
        logoUploadId: '  ',
      })
    ).toEqual({
      name: 'New Name',
      slug: 'new-name',
      description: null,
      contactEmail: 'a@b.com',
      websiteUrl: 'https://example.com/',
      location: null,
      accreditations: ['X'],
      logoUploadId: null,
    });
  });

  it('rejects invalid patch values', () => {
    expect(() => normalizeOrganizationPatch({ slug: '---' })).toThrow(
      'slug must contain letters or numbers.'
    );
    expect(() =>
      normalizeOrganizationPatch({ websiteUrl: 'ftp://example.com' })
    ).toThrow('websiteUrl must use http or https.');
  });
});
