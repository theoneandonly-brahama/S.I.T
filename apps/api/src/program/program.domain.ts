export const PROGRAM_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

export const PROGRAM_LOCALES = ['fr', 'en', 'ar'] as const;
export type ProgramLocale = (typeof PROGRAM_LOCALES)[number];

export const PROGRAM_TITLE_MAX_LENGTH = 200;
export const PROGRAM_SLUG_MAX_LENGTH = 200;
export const PROGRAM_DESCRIPTION_MAX_LENGTH = 5000;
export const PROGRAM_FIELD_MAX_LENGTH = 120;
export const PROGRAM_LEVEL_MAX_LENGTH = 120;
export const PROGRAM_DEGREE_MAX_LENGTH = 120;
export const PROGRAM_ELIGIBILITY_MAX_LENGTH = 5000;
export const PROGRAM_TEACHING_LANGUAGE_MAX_LENGTH = 64;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

export class ProgramDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProgramDomainError';
  }
}

export interface ProgramTranslationInput {
  locale: ProgramLocale;
  title: string;
  description?: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
}

export interface NormalizedProgramTranslation {
  locale: ProgramLocale;
  title: string;
  description: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
}

export interface ProgramInput {
  title: string;
  slug?: string;
  description?: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
  teachingLanguage: string;
  defaultLocale?: ProgramLocale;
  translations?: ProgramTranslationInput[];
  tuitionFeeAmount?: string | number | null;
  tuitionFeeCurrency?: string | null;
  applicationDeadline: string | Date;
  status?: ProgramStatus;
}

export interface NormalizedProgramInput {
  title: string;
  slug: string;
  description: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
  teachingLanguage: string;
  defaultLocale: ProgramLocale;
  translations: NormalizedProgramTranslation[];
  tuitionFeeAmount: string | null;
  tuitionFeeCurrency: string | null;
  applicationDeadline: Date;
  status: ProgramStatus;
}

export interface ProgramPatchInput {
  title?: string;
  slug?: string;
  description?: string | null;
  field?: string;
  level?: string;
  degree?: string;
  eligibilityCriteria?: string;
  teachingLanguage?: string;
  defaultLocale?: ProgramLocale;
  translations?: ProgramTranslationInput[];
  tuitionFeeAmount?: string | number | null;
  tuitionFeeCurrency?: string | null;
  applicationDeadline?: string | Date;
}

export type NormalizedProgramPatch = Partial<
  Omit<NormalizedProgramInput, 'status'>
>;

export function normalizeSlug(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-/, '')
    .replace(/-$/, '');
}

function normalizeRequiredText(
  value: string | undefined,
  maxLength: number,
  field: string
): string {
  const normalized = value?.trim() ?? '';
  if (normalized.length === 0)
    throw new ProgramDomainError(`${field} is required.`);
  if (normalized.length > maxLength)
    throw new ProgramDomainError(
      `${field} must be at most ${maxLength} characters.`
    );
  return normalized;
}

function normalizeOptionalText(
  value: string | null | undefined,
  maxLength: number,
  field: string
): string | null {
  if (value === undefined || value === null) return null;
  const normalized = value.trim();
  if (normalized.length === 0) return null;
  if (normalized.length > maxLength)
    throw new ProgramDomainError(
      `${field} must be at most ${maxLength} characters.`
    );
  return normalized;
}

function normalizeSlugField(value: string, field: string): string {
  const raw = normalizeRequiredText(value, PROGRAM_SLUG_MAX_LENGTH, field);
  const slug = normalizeSlug(raw);
  if (slug.length === 0)
    throw new ProgramDomainError(`${field} must contain letters or numbers.`);
  if (slug.length > PROGRAM_SLUG_MAX_LENGTH)
    throw new ProgramDomainError(
      `${field} must be at most ${PROGRAM_SLUG_MAX_LENGTH} characters.`
    );
  if (!SLUG_PATTERN.test(slug))
    throw new ProgramDomainError(`${field} format is invalid.`);
  return slug;
}

function normalizeDeadline(value: string | Date | undefined): Date {
  if (value === undefined || value === null || (value as unknown) === '') {
    throw new ProgramDomainError('applicationDeadline is required.');
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new ProgramDomainError('applicationDeadline must be a valid date.');
  return date;
}

function normalizeFeeAmount(
  value: string | number | null | undefined
): string | null {
  if (value === undefined || value === null || value === '') return null;
  const raw = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(raw) || raw < 0)
    throw new ProgramDomainError(
      'tuitionFeeAmount must be a non-negative number.'
    );
  return raw.toFixed(2);
}

function normalizeCurrency(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const normalized = value.trim().toUpperCase();
  if (normalized.length === 0) return null;
  if (!CURRENCY_PATTERN.test(normalized))
    throw new ProgramDomainError(
      'tuitionFeeCurrency must be a 3-letter ISO code.'
    );
  return normalized;
}

function normalizeLocale(
  value: string | undefined,
  field: string
): ProgramLocale {
  const normalized = value?.trim() as ProgramLocale | undefined;
  if (!normalized || !PROGRAM_LOCALES.includes(normalized)) {
    throw new ProgramDomainError(
      `${field} must be one of: ${PROGRAM_LOCALES.join(', ')}.`
    );
  }
  return normalized;
}

function normalizeTranslation(
  input: ProgramTranslationInput,
  index: number
): NormalizedProgramTranslation {
  const locale = normalizeLocale(input.locale, `translations[${index}].locale`);
  return {
    locale,
    title: normalizeRequiredText(
      input.title,
      PROGRAM_TITLE_MAX_LENGTH,
      `translations[${index}].title`
    ),
    description: normalizeOptionalText(
      input.description,
      PROGRAM_DESCRIPTION_MAX_LENGTH,
      `translations[${index}].description`
    ),
    field: normalizeRequiredText(
      input.field,
      PROGRAM_FIELD_MAX_LENGTH,
      `translations[${index}].field`
    ),
    level: normalizeRequiredText(
      input.level,
      PROGRAM_LEVEL_MAX_LENGTH,
      `translations[${index}].level`
    ),
    degree: normalizeRequiredText(
      input.degree,
      PROGRAM_DEGREE_MAX_LENGTH,
      `translations[${index}].degree`
    ),
    eligibilityCriteria: normalizeRequiredText(
      input.eligibilityCriteria,
      PROGRAM_ELIGIBILITY_MAX_LENGTH,
      `translations[${index}].eligibilityCriteria`
    ),
  };
}

function normalizeTranslations(
  translations: ProgramTranslationInput[] | undefined,
  defaultLocale: ProgramLocale,
  canonical: Omit<NormalizedProgramTranslation, 'locale'>
): NormalizedProgramTranslation[] {
  const byLocale = new Map<ProgramLocale, NormalizedProgramTranslation>();
  for (const [index, t] of (translations ?? []).entries()) {
    const normalized = normalizeTranslation(t, index);
    if (byLocale.has(normalized.locale))
      throw new ProgramDomainError(
        `translations locale ${normalized.locale} is duplicated.`
      );
    byLocale.set(normalized.locale, normalized);
  }
  byLocale.set(defaultLocale, { locale: defaultLocale, ...canonical });
  return [...byLocale.values()].sort(
    (a, b) =>
      PROGRAM_LOCALES.indexOf(a.locale) - PROGRAM_LOCALES.indexOf(b.locale)
  );
}

export function normalizeProgramInput(
  input: ProgramInput
): NormalizedProgramInput {
  const status = input.status ?? 'DRAFT';
  if (!PROGRAM_STATUSES.includes(status))
    throw new ProgramDomainError('status is invalid.');
  const defaultLocale = normalizeLocale(
    input.defaultLocale ?? 'fr',
    'defaultLocale'
  );
  const canonical = {
    title: normalizeRequiredText(
      input.title,
      PROGRAM_TITLE_MAX_LENGTH,
      'title'
    ),
    description: normalizeOptionalText(
      input.description,
      PROGRAM_DESCRIPTION_MAX_LENGTH,
      'description'
    ),
    field: normalizeRequiredText(
      input.field,
      PROGRAM_FIELD_MAX_LENGTH,
      'field'
    ),
    level: normalizeRequiredText(
      input.level,
      PROGRAM_LEVEL_MAX_LENGTH,
      'level'
    ),
    degree: normalizeRequiredText(
      input.degree,
      PROGRAM_DEGREE_MAX_LENGTH,
      'degree'
    ),
    eligibilityCriteria: normalizeRequiredText(
      input.eligibilityCriteria,
      PROGRAM_ELIGIBILITY_MAX_LENGTH,
      'eligibilityCriteria'
    ),
  };
  return {
    ...canonical,
    slug: normalizeSlugField(input.slug ?? input.title, 'slug'),
    teachingLanguage: normalizeRequiredText(
      input.teachingLanguage,
      PROGRAM_TEACHING_LANGUAGE_MAX_LENGTH,
      'teachingLanguage'
    ),
    defaultLocale,
    translations: normalizeTranslations(
      input.translations,
      defaultLocale,
      canonical
    ),
    tuitionFeeAmount: normalizeFeeAmount(input.tuitionFeeAmount),
    tuitionFeeCurrency: normalizeCurrency(input.tuitionFeeCurrency),
    applicationDeadline: normalizeDeadline(input.applicationDeadline),
    status,
  };
}

export function normalizeProgramPatch(
  input: ProgramPatchInput,
  current: {
    defaultLocale: ProgramLocale;
    title: string;
    description: string | null;
    field: string;
    level: string;
    degree: string;
    eligibilityCriteria: string;
  }
): NormalizedProgramPatch {
  const patch: NormalizedProgramPatch = {};
  if (input.title !== undefined)
    patch.title = normalizeRequiredText(
      input.title,
      PROGRAM_TITLE_MAX_LENGTH,
      'title'
    );
  if (input.slug !== undefined)
    patch.slug = normalizeSlugField(input.slug, 'slug');
  if (input.description !== undefined)
    patch.description = normalizeOptionalText(
      input.description,
      PROGRAM_DESCRIPTION_MAX_LENGTH,
      'description'
    );
  if (input.field !== undefined)
    patch.field = normalizeRequiredText(
      input.field,
      PROGRAM_FIELD_MAX_LENGTH,
      'field'
    );
  if (input.level !== undefined)
    patch.level = normalizeRequiredText(
      input.level,
      PROGRAM_LEVEL_MAX_LENGTH,
      'level'
    );
  if (input.degree !== undefined)
    patch.degree = normalizeRequiredText(
      input.degree,
      PROGRAM_DEGREE_MAX_LENGTH,
      'degree'
    );
  if (input.eligibilityCriteria !== undefined)
    patch.eligibilityCriteria = normalizeRequiredText(
      input.eligibilityCriteria,
      PROGRAM_ELIGIBILITY_MAX_LENGTH,
      'eligibilityCriteria'
    );
  if (input.teachingLanguage !== undefined)
    patch.teachingLanguage = normalizeRequiredText(
      input.teachingLanguage,
      PROGRAM_TEACHING_LANGUAGE_MAX_LENGTH,
      'teachingLanguage'
    );
  if (input.defaultLocale !== undefined)
    patch.defaultLocale = normalizeLocale(input.defaultLocale, 'defaultLocale');
  if (input.tuitionFeeAmount !== undefined)
    patch.tuitionFeeAmount = normalizeFeeAmount(input.tuitionFeeAmount);
  if (input.tuitionFeeCurrency !== undefined)
    patch.tuitionFeeCurrency = normalizeCurrency(input.tuitionFeeCurrency);
  if (input.applicationDeadline !== undefined)
    patch.applicationDeadline = normalizeDeadline(input.applicationDeadline);
  const defaultLocale = patch.defaultLocale ?? current.defaultLocale;
  const canonical = {
    title: patch.title ?? current.title,
    description:
      patch.description !== undefined ? patch.description : current.description,
    field: patch.field ?? current.field,
    level: patch.level ?? current.level,
    degree: patch.degree ?? current.degree,
    eligibilityCriteria:
      patch.eligibilityCriteria ?? current.eligibilityCriteria,
  };
  if (
    input.translations !== undefined ||
    input.defaultLocale !== undefined ||
    input.title !== undefined ||
    input.description !== undefined ||
    input.field !== undefined ||
    input.level !== undefined ||
    input.degree !== undefined ||
    input.eligibilityCriteria !== undefined
  ) {
    patch.translations = normalizeTranslations(
      input.translations,
      defaultLocale,
      canonical
    );
  }
  return patch;
}

export interface ProgramPublishReadiness {
  ready: boolean;
  errors: string[];
}

export function getProgramPublishReadiness(program: {
  degree: string | null | undefined;
  level: string | null | undefined;
  field: string | null | undefined;
  tuitionFeeAmount: unknown;
  tuitionFeeCurrency: string | null | undefined;
  teachingLanguage: string | null | undefined;
  applicationDeadline: Date | null | undefined;
  organizationId: string | null | undefined;
  title: string | null | undefined;
  eligibilityCriteria: string | null | undefined;
}): ProgramPublishReadiness {
  const errors: string[] = [];
  if (!program.organizationId) errors.push('organization is required.');
  if (!program.title?.trim()) errors.push('title is required.');
  if (!program.degree?.trim()) errors.push('degree is required.');
  if (!program.level?.trim()) errors.push('level is required.');
  if (!program.field?.trim()) errors.push('field is required.');
  if (
    program.tuitionFeeAmount === null ||
    program.tuitionFeeAmount === undefined
  )
    errors.push('tuitionFeeAmount is required.');
  if (!program.tuitionFeeCurrency?.trim())
    errors.push('tuitionFeeCurrency is required.');
  if (
    !program.teachingLanguage?.trim() ||
    program.teachingLanguage.trim() === 'Unspecified'
  )
    errors.push('teachingLanguage is required.');
  if (
    !(program.applicationDeadline instanceof Date) ||
    Number.isNaN(program.applicationDeadline.getTime())
  )
    errors.push('applicationDeadline is required.');
  if (!program.eligibilityCriteria?.trim())
    errors.push('eligibilityCriteria is required.');
  return { ready: errors.length === 0, errors };
}

export function assertProgramPublishReady(
  program: Parameters<typeof getProgramPublishReadiness>[0]
): void {
  const readiness = getProgramPublishReadiness(program);
  if (!readiness.ready)
    throw new ProgramDomainError(
      `Program is not ready for publication: ${readiness.errors.join(' ')}`
    );
}
