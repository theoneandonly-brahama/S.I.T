import { normalizeSlug } from '../organization/organization.domain.js';

export const SCHOLARSHIP_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ScholarshipStatus = (typeof SCHOLARSHIP_STATUSES)[number];
export const SCH_LOCALES = ['fr', 'en', 'ar'] as const;
export type SchLocale = (typeof SCH_LOCALES)[number];

export const SCH_TITLE_MAX = 200;
export const SCH_SLUG_MAX = 200;
export const SCH_TEXT_MAX = 5000;
export const SCH_SHORT_MAX = 300;
export const SCH_URL_MAX = 2048;

export class ScholarshipDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScholarshipDomainError';
  }
}

export interface ScholarshipTranslationInput {
  locale: SchLocale;
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount?: string | null;
  coverage?: string | null;
}
export interface NormalizedScholarshipTranslation {
  locale: SchLocale;
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount: string | null;
  coverage: string | null;
}

export interface ScholarshipInput {
  title: string;
  slug: string;
  description: string;
  eligibilityCriteria: string;
  amount?: string | null;
  coverage?: string | null;
  currency?: string | null;
  openingDate?: string | Date | null;
  closingDate?: string | Date | null;
  isExternal?: boolean;
  externalUrl?: string | null;
  organizationId?: string | null;
  defaultLocale?: SchLocale;
  translations?: ScholarshipTranslationInput[];
  status?: ScholarshipStatus;
}
export interface NormalizedScholarshipInput {
  title: string;
  slug: string;
  description: string;
  eligibilityCriteria: string;
  amount: string | null;
  coverage: string | null;
  currency: string | null;
  openingDate: Date | null;
  closingDate: Date | null;
  isExternal: boolean;
  externalUrl: string | null;
  organizationId: string | null;
  defaultLocale: SchLocale;
  translations: NormalizedScholarshipTranslation[];
  status: ScholarshipStatus;
}

function req(v: string | undefined, max: number, field: string) {
  const s = (v ?? '').trim();
  if (!s) throw new ScholarshipDomainError(`${field} is required.`);
  if (s.length > max)
    throw new ScholarshipDomainError(
      `${field} must be at most ${max} characters.`
    );
  return s;
}
function opt(v: string | null | undefined, max: number, field: string) {
  if (v === undefined || v === null) return null;
  const s = v.trim();
  if (!s) return null;
  if (s.length > max)
    throw new ScholarshipDomainError(
      `${field} must be at most ${max} characters.`
    );
  return s;
}
function dateOpt(v: string | Date | null | undefined, field: string) {
  if (v === undefined || v === null || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime()))
    throw new ScholarshipDomainError(`${field} must be a valid date.`);
  return d;
}
function normalizeUrl(v: string | null | undefined): string | null {
  const s = opt(v, SCH_URL_MAX, 'externalUrl');
  if (!s) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new ScholarshipDomainError('externalUrl must be a valid URL.');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:')
    throw new ScholarshipDomainError('externalUrl must use http or https.');
  return u.toString();
}
function normalizeTranslations(
  translations: ScholarshipTranslationInput[] | undefined,
  defaultLocale: SchLocale,
  fallback: Omit<NormalizedScholarshipTranslation, 'locale'>
) {
  const by = new Map<SchLocale, NormalizedScholarshipTranslation>();
  for (const t of translations ?? []) {
    if (!SCH_LOCALES.includes(t.locale))
      throw new ScholarshipDomainError('translation locale is invalid.');
    by.set(t.locale, {
      locale: t.locale,
      title: req(t.title, SCH_TITLE_MAX, `translations.${t.locale}.title`),
      description: req(
        t.description,
        SCH_TEXT_MAX,
        `translations.${t.locale}.description`
      ),
      eligibilityCriteria: req(
        t.eligibilityCriteria,
        SCH_TEXT_MAX,
        `translations.${t.locale}.eligibilityCriteria`
      ),
      amount: opt(t.amount, SCH_SHORT_MAX, `translations.${t.locale}.amount`),
      coverage: opt(
        t.coverage,
        SCH_SHORT_MAX,
        `translations.${t.locale}.coverage`
      ),
    });
  }
  if (!by.has(defaultLocale))
    by.set(defaultLocale, { locale: defaultLocale, ...fallback });
  return SCH_LOCALES.filter((l) => by.has(l)).map((l) => by.get(l)!);
}

export function normalizeScholarshipInput(
  input: ScholarshipInput
): NormalizedScholarshipInput {
  const title = req(input.title, SCH_TITLE_MAX, 'title');
  const slug = normalizeSlug(req(input.slug, SCH_SLUG_MAX, 'slug'));
  if (!slug)
    throw new ScholarshipDomainError('slug must contain letters or numbers.');
  const description = req(input.description, SCH_TEXT_MAX, 'description');
  const eligibilityCriteria = req(
    input.eligibilityCriteria,
    SCH_TEXT_MAX,
    'eligibilityCriteria'
  );
  const status = input.status ?? 'DRAFT';
  if (!SCHOLARSHIP_STATUSES.includes(status))
    throw new ScholarshipDomainError('status is invalid.');
  const defaultLocale = input.defaultLocale ?? 'fr';
  if (!SCH_LOCALES.includes(defaultLocale))
    throw new ScholarshipDomainError('defaultLocale is invalid.');
  const openingDate = dateOpt(input.openingDate, 'openingDate');
  const closingDate = dateOpt(input.closingDate, 'closingDate');
  if (openingDate && closingDate && closingDate < openingDate)
    throw new ScholarshipDomainError(
      'closingDate must be on or after openingDate.'
    );
  const isExternal = input.isExternal ?? false;
  const externalUrl = normalizeUrl(input.externalUrl);
  if (isExternal && !externalUrl)
    throw new ScholarshipDomainError(
      'externalUrl is required when isExternal is true.'
    );
  if (!isExternal && externalUrl)
    throw new ScholarshipDomainError(
      'externalUrl must be empty when isExternal is false.'
    );
  const amount = opt(input.amount, SCH_SHORT_MAX, 'amount');
  const coverage = opt(input.coverage, SCH_SHORT_MAX, 'coverage');
  const currency = opt(input.currency, 10, 'currency');
  const organizationId = opt(input.organizationId, 100, 'organizationId');
  const translations = normalizeTranslations(
    input.translations,
    defaultLocale,
    { title, description, eligibilityCriteria, amount, coverage }
  );
  return {
    title,
    slug,
    description,
    eligibilityCriteria,
    amount,
    coverage,
    currency,
    openingDate,
    closingDate,
    isExternal,
    externalUrl,
    organizationId,
    defaultLocale,
    translations,
    status,
  };
}

export type ScholarshipPatchInput = Partial<Omit<ScholarshipInput, 'status'>>;
export function normalizeScholarshipPatch(
  input: ScholarshipPatchInput
): Partial<NormalizedScholarshipInput> {
  const out: Partial<NormalizedScholarshipInput> = {};
  if (input.title !== undefined)
    out.title = req(input.title, SCH_TITLE_MAX, 'title');
  if (input.slug !== undefined) {
    const slug = normalizeSlug(req(input.slug, SCH_SLUG_MAX, 'slug'));
    if (!slug)
      throw new ScholarshipDomainError('slug must contain letters or numbers.');
    out.slug = slug;
  }
  if (input.description !== undefined)
    out.description = req(input.description, SCH_TEXT_MAX, 'description');
  if (input.eligibilityCriteria !== undefined)
    out.eligibilityCriteria = req(
      input.eligibilityCriteria,
      SCH_TEXT_MAX,
      'eligibilityCriteria'
    );
  if (input.amount !== undefined)
    out.amount = opt(input.amount, SCH_SHORT_MAX, 'amount');
  if (input.coverage !== undefined)
    out.coverage = opt(input.coverage, SCH_SHORT_MAX, 'coverage');
  if (input.currency !== undefined)
    out.currency = opt(input.currency, 10, 'currency');
  if (input.openingDate !== undefined)
    out.openingDate = dateOpt(input.openingDate, 'openingDate');
  if (input.closingDate !== undefined)
    out.closingDate = dateOpt(input.closingDate, 'closingDate');
  if (input.isExternal !== undefined) out.isExternal = input.isExternal;
  if (input.externalUrl !== undefined)
    out.externalUrl = normalizeUrl(input.externalUrl);
  if (input.organizationId !== undefined)
    out.organizationId = opt(input.organizationId, 100, 'organizationId');
  if (input.defaultLocale !== undefined) {
    if (!SCH_LOCALES.includes(input.defaultLocale))
      throw new ScholarshipDomainError('defaultLocale is invalid.');
    out.defaultLocale = input.defaultLocale;
  }
  if (input.translations !== undefined) {
    const by = new Map<SchLocale, NormalizedScholarshipTranslation>();
    for (const t of input.translations) {
      if (!SCH_LOCALES.includes(t.locale))
        throw new ScholarshipDomainError('translation locale is invalid.');
      by.set(t.locale, {
        locale: t.locale,
        title: req(t.title, SCH_TITLE_MAX, `translations.${t.locale}.title`),
        description: req(
          t.description,
          SCH_TEXT_MAX,
          `translations.${t.locale}.description`
        ),
        eligibilityCriteria: req(
          t.eligibilityCriteria,
          SCH_TEXT_MAX,
          `translations.${t.locale}.eligibilityCriteria`
        ),
        amount: opt(t.amount, SCH_SHORT_MAX, `translations.${t.locale}.amount`),
        coverage: opt(
          t.coverage,
          SCH_SHORT_MAX,
          `translations.${t.locale}.coverage`
        ),
      });
    }
    out.translations = Array.from(by.values());
  }
  return out;
}

export function validateScholarshipExternalBoundary(
  isExternal: boolean,
  externalUrl: string | null
) {
  if (isExternal && !externalUrl)
    throw new ScholarshipDomainError(
      'externalUrl is required when isExternal is true.'
    );
  if (!isExternal && externalUrl)
    throw new ScholarshipDomainError(
      'externalUrl must be empty when isExternal is false.'
    );
}

export function assertCanPublishScholarship(status: ScholarshipStatus): void {
  if (status === 'ARCHIVED')
    throw new ScholarshipDomainError(
      'Archived scholarships cannot be published.'
    );
}
