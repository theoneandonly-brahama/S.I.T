import { describe, expect, it } from 'vitest';
import { scoreProgramRecommendation } from './recommendation.domain.js';

describe('recommendation domain (E4-US3 criteria)', () => {
  const base = {
    title: 'Computer Science',
    field: 'Computer Science',
    degree: 'Bachelor',
    level: 'Licence',
    description: 'Programming and data',
    eligibilityCriteria: 'Open to international students',
    tuitionFeeAmount: 3000,
    tuitionFeeCurrency: 'TND',
    applicationDeadline: new Date('2027-01-01'),
  };
  const now = new Date('2026-01-01');

  it('excludes closed programs', () => {
    expect(
      scoreProgramRecommendation({
        profileNationality: 'Tunisian',
        profileStudyLevel: 'Licence',
        profileMaxBudgetTnd: 5000,
        profileInterests: ['programming'],
        program: { ...base, applicationDeadline: new Date('2020-01-01') },
        now,
      })
    ).toBeNull();
  });

  it('compares nationality, study level, budget, interests deterministically', () => {
    const input = {
      profileNationality: 'Tunisian',
      profileStudyLevel: 'Licence',
      profileMaxBudgetTnd: 5000,
      profileInterests: ['programming', 'data'],
      program: base,
      now,
    };
    const a = scoreProgramRecommendation(input);
    const b = scoreProgramRecommendation(input);
    expect(a).toEqual(b);
    expect(a?.reasons.map((r) => r.criterion)).toEqual([
      'nationality_match',
      'study_level_match',
      'budget_match',
      'interests_match',
    ]);
    expect(a?.score).toBe(1);
  });

  it('marks missing profile criteria as incomplete and gives no false match', () => {
    const r = scoreProgramRecommendation({
      profileInterests: [],
      program: base,
      now,
    });
    expect(r?.score).toBe(0);
    expect(r?.incompleteProfile).toEqual(
      expect.arrayContaining([
        'nationality',
        'studyLevel',
        'maxBudgetTnd',
        'interests',
      ])
    );
    expect(
      r?.reasons.find((x) => x.criterion === 'budget_match')?.matched
    ).toBe(false);
  });

  it('fails budget when tuition exceeds max budget', () => {
    const r = scoreProgramRecommendation({
      profileNationality: 'Tunisian',
      profileStudyLevel: 'Licence',
      profileMaxBudgetTnd: 1000,
      profileInterests: ['programming'],
      program: base,
      now,
    });
    expect(
      r?.reasons.find((x) => x.criterion === 'budget_match')?.matched
    ).toBe(false);
    expect(r?.score).toBe(0.75);
  });

  it('handles non-TND currency conservatively', () => {
    const r = scoreProgramRecommendation({
      profileNationality: 'Tunisian',
      profileStudyLevel: 'Licence',
      profileMaxBudgetTnd: 9000,
      profileInterests: ['programming'],
      program: { ...base, tuitionFeeCurrency: 'EUR' },
      now,
    });
    expect(
      r?.reasons.find((x) => x.criterion === 'budget_match')?.matched
    ).toBe(false);
    expect(
      r?.reasons.find((x) => x.criterion === 'budget_match')?.reason
    ).toMatch(/cannot reliably compare/i);
  });
});
