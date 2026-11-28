export interface RecommendationWeights {
  nationalityMatch: number;
  studyLevelMatch: number;
  budgetMatch: number;
  interestsMatch: number;
}

export const DEFAULT_RECOMMENDATION_WEIGHTS: RecommendationWeights = {
  nationalityMatch: 0.25,
  studyLevelMatch: 0.25,
  budgetMatch: 0.25,
  interestsMatch: 0.25,
};

export interface RecommendationReason {
  criterion: string;
  weight: number;
  contribution: number;
  matched: boolean;
  reason: string;
}

export interface RecommendationScore {
  score: number;
  reasons: RecommendationReason[];
  incompleteProfile: string[];
}

function normalize(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function tokens(value: string | null | undefined): string[] {
  return normalize(value)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

function hasAnyToken(haystack: string, needles: string[]): boolean {
  return needles.some((n) => n.length >= 3 && haystack.includes(n));
}

export function scoreProgramRecommendation(input: {
  profileNationality?: string | null;
  profileStudyLevel?: string | null;
  profileMaxBudgetTnd?: number | null;
  profileInterests?: string[] | null;
  // legacy/fallback signals retained for incomplete-profile guidance
  profileSkills?: string[] | null;
  program: {
    title: string;
    field: string;
    degree: string;
    level: string;
    description: string | null;
    eligibilityCriteria?: string | null;
    tuitionFeeAmount?: number | null;
    tuitionFeeCurrency?: string | null;
    applicationDeadline: Date;
  };
  weights?: RecommendationWeights;
  now?: Date;
}): RecommendationScore | null {
  const now = input.now ?? new Date();
  if (input.program.applicationDeadline.getTime() < now.getTime()) return null;

  const weights = input.weights ?? DEFAULT_RECOMMENDATION_WEIGHTS;
  const reasons: RecommendationReason[] = [];
  const incompleteProfile: string[] = [];

  // Nationality
  const nationality = normalize(input.profileNationality);
  const eligibility = normalize(input.program.eligibilityCriteria);
  const programText = normalize(
    [
      input.program.title,
      input.program.field,
      input.program.description,
      input.program.eligibilityCriteria,
    ]
      .filter(Boolean)
      .join(' ')
  );
  const openNationality = [
    'international',
    'open to all',
    'all nationalities',
    'any nationality',
    'etranger',
    'foreign',
    'toutes nationalites',
  ];
  const restrictiveNationality =
    /\b(nationalit|citizen|citoyen|reserved for|only for|must be)\b/.test(
      eligibility
    );
  const programHasOpenNationality = openNationality.some((s) =>
    eligibility.includes(s)
  );
  const programHasNationalityRule =
    restrictiveNationality && !programHasOpenNationality;
  let nationalityMatched = false;
  let nationalityContribution = 0;
  let nationalityReason: string;
  if (!nationality) {
    incompleteProfile.push('nationality');
    nationalityReason =
      'Add your nationality to improve recommendation accuracy.';
  } else if (programHasNationalityRule) {
    nationalityMatched =
      eligibility.includes(nationality) ||
      hasAnyToken(eligibility, tokens(nationality));
    nationalityContribution = nationalityMatched ? weights.nationalityMatch : 0;
    nationalityReason = nationalityMatched
      ? 'Your nationality matches the program eligibility criteria.'
      : 'Your nationality does not clearly match the program eligibility criteria.';
  } else {
    nationalityMatched = true;
    nationalityContribution = weights.nationalityMatch;
    nationalityReason =
      'No restrictive nationality requirement detected; your profile nationality is compatible.';
  }
  reasons.push({
    criterion: 'nationality_match',
    weight: weights.nationalityMatch,
    contribution: nationalityContribution,
    matched: nationalityMatched,
    reason: nationalityReason,
  });

  // Study level
  const studyLevel = normalize(input.profileStudyLevel);
  const programLevel = normalize(
    [input.program.level, input.program.degree].filter(Boolean).join(' ')
  );
  let studyMatched = false;
  let studyContribution = 0;
  let studyReason: string;
  if (!studyLevel) {
    incompleteProfile.push('studyLevel');
    studyReason = 'Add your study level to improve recommendation accuracy.';
  } else {
    const studyTokens = tokens(studyLevel);
    studyMatched =
      studyTokens.length > 0 && hasAnyToken(programLevel, studyTokens);
    // also direct containment for common labels
    if (!studyMatched)
      studyMatched =
        programLevel.includes(studyLevel) ||
        studyLevel.includes(normalize(input.program.level));
    studyContribution = studyMatched ? weights.studyLevelMatch : 0;
    studyReason = studyMatched
      ? `Your study level matches the program level/degree (${input.program.level} / ${input.program.degree}).`
      : `Your study level does not clearly match the program level/degree (${input.program.level} / ${input.program.degree}).`;
  }
  reasons.push({
    criterion: 'study_level_match',
    weight: weights.studyLevelMatch,
    contribution: studyContribution,
    matched: studyMatched,
    reason: studyReason,
  });

  // Budget (TND)
  const budget = input.profileMaxBudgetTnd;
  const fee = input.program.tuitionFeeAmount;
  const currency = normalize(input.program.tuitionFeeCurrency);
  let budgetMatched = false;
  let budgetContribution = 0;
  let budgetReason: string;
  if (budget == null || Number.isNaN(Number(budget))) {
    incompleteProfile.push('maxBudgetTnd');
    budgetReason =
      'Add your maximum budget (TND) to improve recommendation accuracy.';
  } else if (fee == null) {
    budgetMatched = true;
    budgetContribution = weights.budgetMatch;
    budgetReason =
      'Program tuition is not specified; budget cannot be a barrier based on available data.';
  } else if (currency && currency !== 'tnd') {
    budgetMatched = false;
    budgetContribution = 0;
    budgetReason = `Program tuition is in ${input.program.tuitionFeeCurrency}; cannot reliably compare with your TND budget.`;
  } else {
    budgetMatched = Number(fee) <= Number(budget);
    budgetContribution = budgetMatched ? weights.budgetMatch : 0;
    budgetReason = budgetMatched
      ? `Program tuition (${Number(fee)} TND) is within your maximum budget (${Number(budget)} TND).`
      : `Program tuition (${Number(fee)} TND) exceeds your maximum budget (${Number(budget)} TND).`;
  }
  reasons.push({
    criterion: 'budget_match',
    weight: weights.budgetMatch,
    contribution: budgetContribution,
    matched: budgetMatched,
    reason: budgetReason,
  });

  // Interests
  const interests = (input.profileInterests ?? [])
    .map((s) => normalize(s))
    .filter(Boolean);
  let interestsMatched = false;
  let interestsContribution = 0;
  let interestsReason: string;
  if (interests.length === 0) {
    incompleteProfile.push('interests');
    interestsReason = 'Add your interests to improve recommendation accuracy.';
  } else {
    const interestTokens = interests.flatMap((i) => tokens(i));
    const overlap = interestTokens.filter((t) => programText.includes(t));
    interestsMatched = overlap.length > 0;
    interestsContribution = interestsMatched ? weights.interestsMatch : 0;
    interestsReason = interestsMatched
      ? `Your interests align with the program (${[...new Set(overlap)].slice(0, 4).join(', ')}).`
      : 'Your interests do not clearly align with this program yet.';
  }
  reasons.push({
    criterion: 'interests_match',
    weight: weights.interestsMatch,
    contribution: interestsContribution,
    matched: interestsMatched,
    reason: interestsReason,
  });

  const score = Number(
    reasons.reduce((sum, r) => sum + r.contribution, 0).toFixed(4)
  );
  return { score, reasons, incompleteProfile: [...new Set(incompleteProfile)] };
}
