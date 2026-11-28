import { describe, expect, it } from 'vitest';
import {
  assertProgramPublishReady,
  getProgramPublishReadiness,
  normalizeProgramInput,
  normalizeProgramPatch,
  ProgramDomainError,
} from './program.domain.js';

describe('program domain', () => {
  it('normalizes create input and auto-upserts default locale translation', () => {
    const normalized = normalizeProgramInput({
      title: '  MSc CS  ',
      slug: 'MSc CS',
      description: '  desc ',
      field: ' CS ',
      level: ' Master ',
      degree: ' MSc ',
      eligibilityCriteria: ' Bachelor degree ',
      teachingLanguage: ' English ',
      defaultLocale: 'fr',
      tuitionFeeAmount: '1200.5',
      tuitionFeeCurrency: 'usd',
      applicationDeadline: '2027-01-01T00:00:00.000Z',
    });
    expect(normalized).toMatchObject({
      title: 'MSc CS',
      slug: 'msc-cs',
      description: 'desc',
      field: 'CS',
      level: 'Master',
      degree: 'MSc',
      eligibilityCriteria: 'Bachelor degree',
      teachingLanguage: 'English',
      defaultLocale: 'fr',
      tuitionFeeAmount: '1200.50',
      tuitionFeeCurrency: 'USD',
      status: 'DRAFT',
    });
    expect(normalized.translations).toEqual([
      {
        locale: 'fr',
        title: 'MSc CS',
        description: 'desc',
        field: 'CS',
        level: 'Master',
        degree: 'MSc',
        eligibilityCriteria: 'Bachelor degree',
      },
    ]);
  });

  it('rejects invalid fields and duplicate translation locales', () => {
    expect(() =>
      normalizeProgramInput({
        title: '',
        field: 'F',
        level: 'L',
        degree: 'D',
        eligibilityCriteria: 'E',
        teachingLanguage: 'English',
        applicationDeadline: '2027-01-01',
      } as unknown as Parameters<typeof normalizeProgramInput>[0])
    ).toThrow(ProgramDomainError);
    expect(() =>
      normalizeProgramInput({
        title: 'T',
        field: 'F',
        level: 'L',
        degree: 'D',
        eligibilityCriteria: 'E',
        teachingLanguage: 'English',
        applicationDeadline: '2027-01-01',
        translations: [
          {
            locale: 'en',
            title: 'T',
            description: null,
            field: 'F',
            level: 'L',
            degree: 'D',
            eligibilityCriteria: 'E',
          },
          {
            locale: 'en',
            title: 'T2',
            description: null,
            field: 'F',
            level: 'L',
            degree: 'D',
            eligibilityCriteria: 'E',
          },
        ],
      })
    ).toThrow('translations locale en is duplicated.');
  });

  it('normalizes patch with current context and auto-upserts default locale', () => {
    const patch = normalizeProgramPatch(
      {
        description: null,
        tuitionFeeAmount: null,
        tuitionFeeCurrency: null,
        slug: 'New Slug',
        teachingLanguage: 'French',
      },
      {
        defaultLocale: 'fr',
        title: 'Old',
        description: 'Old desc',
        field: 'F',
        level: 'L',
        degree: 'D',
        eligibilityCriteria: 'E',
      }
    );
    expect(patch).toMatchObject({
      description: null,
      tuitionFeeAmount: null,
      tuitionFeeCurrency: null,
      slug: 'new-slug',
      teachingLanguage: 'French',
    });
    expect(patch.translations?.find((t) => t.locale === 'fr')).toMatchObject({
      title: 'Old',
      description: null,
    });
  });

  it('computes publication readiness and enforces required fields', () => {
    const missing = getProgramPublishReadiness({
      organizationId: 'org',
      title: 'T',
      degree: 'D',
      level: 'L',
      field: 'F',
      tuitionFeeAmount: null,
      tuitionFeeCurrency: null,
      teachingLanguage: 'Unspecified',
      applicationDeadline: new Date('2027-01-01T00:00:00.000Z'),
      eligibilityCriteria: 'E',
    });
    expect(missing.ready).toBe(false);
    expect(missing.errors).toEqual(
      expect.arrayContaining([
        'tuitionFeeAmount is required.',
        'tuitionFeeCurrency is required.',
        'teachingLanguage is required.',
      ])
    );

    expect(() =>
      assertProgramPublishReady({
        organizationId: 'org',
        title: 'T',
        degree: 'D',
        level: 'L',
        field: 'F',
        tuitionFeeAmount: '100.00',
        tuitionFeeCurrency: 'TND',
        teachingLanguage: 'English',
        applicationDeadline: new Date('2027-01-01T00:00:00.000Z'),
        eligibilityCriteria: 'E',
      })
    ).not.toThrow();
  });
});
