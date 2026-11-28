import { normalizeSlug } from '../organization/organization.domain.js';

export const ALTERNANCE_OFFER_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'ARCHIVED',
] as const;
export type AlternanceOfferStatus = (typeof ALTERNANCE_OFFER_STATUSES)[number];
export const ALTERNANCE_CONTRACT_TYPES = [
  'APPRENTICESHIP',
  'INTERNSHIP',
  'PROFESSIONAL_CONTRACT',
  'OTHER',
] as const;
export type AlternanceContractType = (typeof ALTERNANCE_CONTRACT_TYPES)[number];
export const OFFER_LOCALES = ['fr', 'en', 'ar'] as const;
export type OfferLocale = (typeof OFFER_LOCALES)[number];

export const OFFER_TITLE_MAX = 200;
export const OFFER_SLUG_MAX = 200;
export const OFFER_DESCRIPTION_MAX = 5000;
export const OFFER_LOCATION_MAX = 200;
export const OFFER_SKILL_MAX = 80;
export const OFFER_SKILLS_MAX = 30;

export class AlternanceOfferDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AlternanceOfferDomainError';
  }
}

export interface OfferTranslationInput {
  locale: OfferLocale;
  title: string;
  description: string;
  location?: string | null;
}
export interface NormalizedOfferTranslation {
  locale: OfferLocale;
  title: string;
  description: string;
  location: string | null;
}

export interface AlternanceOfferInput {
  title: string;
  slug: string;
  description: string;
  contractType: AlternanceContractType;
  startDate: string | Date;
  endDate?: string | Date | null;
  location?: string | null;
  skills?: string[];
  defaultLocale?: OfferLocale;
  translations?: OfferTranslationInput[];
  status?: AlternanceOfferStatus;
}
export interface NormalizedAlternanceOfferInput {
  title: string;
  slug: string;
  description: string;
  contractType: AlternanceContractType;
  startDate: Date;
  endDate: Date | null;
  location: string | null;
  skills: string[];
  defaultLocale: OfferLocale;
  translations: NormalizedOfferTranslation[];
  status: AlternanceOfferStatus;
}

function req(value: string | undefined, max: number, field: string): string {
  const v = (value ?? '').trim();
  if (!v) throw new AlternanceOfferDomainError(`${field} is required.`);
  if (v.length > max)
    throw new AlternanceOfferDomainError(
      `${field} must be at most ${max} characters.`
    );
  return v;
}
function opt(
  value: string | null | undefined,
  max: number,
  field: string
): string | null {
  if (value === undefined || value === null) return null;
  const v = value.trim();
  if (!v) return null;
  if (v.length > max)
    throw new AlternanceOfferDomainError(
      `${field} must be at most ${max} characters.`
    );
  return v;
}
function parseDate(value: string | Date, field: string): Date {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime()))
    throw new AlternanceOfferDomainError(`${field} must be a valid date.`);
  return d;
}
function normalizeSkills(skills: string[] | undefined): string[] {
  const out: string[] = [];
  for (const s of skills ?? []) {
    const v = String(s).trim();
    if (!v) continue;
    if (v.length > OFFER_SKILL_MAX)
      throw new AlternanceOfferDomainError(
        `skills items must be at most ${OFFER_SKILL_MAX} characters.`
      );
    if (!out.includes(v)) out.push(v);
  }
  if (out.length > OFFER_SKILLS_MAX)
    throw new AlternanceOfferDomainError(
      `skills must have at most ${OFFER_SKILLS_MAX} items.`
    );
  return out;
}
function normalizeTranslations(
  translations: OfferTranslationInput[] | undefined,
  defaultLocale: OfferLocale,
  fallback: { title: string; description: string; location: string | null }
): NormalizedOfferTranslation[] {
  const by = new Map<OfferLocale, NormalizedOfferTranslation>();
  for (const t of translations ?? []) {
    if (!OFFER_LOCALES.includes(t.locale))
      throw new AlternanceOfferDomainError('translation locale is invalid.');
    by.set(t.locale, {
      locale: t.locale,
      title: req(t.title, OFFER_TITLE_MAX, `translations.${t.locale}.title`),
      description: req(
        t.description,
        OFFER_DESCRIPTION_MAX,
        `translations.${t.locale}.description`
      ),
      location: opt(
        t.location,
        OFFER_LOCATION_MAX,
        `translations.${t.locale}.location`
      ),
    });
  }
  if (!by.has(defaultLocale))
    by.set(defaultLocale, { locale: defaultLocale, ...fallback });
  return OFFER_LOCALES.filter((l) => by.has(l)).map((l) => by.get(l)!);
}

export function normalizeAlternanceOfferInput(
  input: AlternanceOfferInput
): NormalizedAlternanceOfferInput {
  const title = req(input.title, OFFER_TITLE_MAX, 'title');
  const slug = normalizeSlug(req(input.slug, OFFER_SLUG_MAX, 'slug'));
  if (!slug)
    throw new AlternanceOfferDomainError(
      'slug must contain letters or numbers.'
    );
  const description = req(
    input.description,
    OFFER_DESCRIPTION_MAX,
    'description'
  );
  if (!ALTERNANCE_CONTRACT_TYPES.includes(input.contractType))
    throw new AlternanceOfferDomainError('contractType is invalid.');
  const status = input.status ?? 'DRAFT';
  if (!ALTERNANCE_OFFER_STATUSES.includes(status))
    throw new AlternanceOfferDomainError('status is invalid.');
  const defaultLocale = input.defaultLocale ?? 'fr';
  if (!OFFER_LOCALES.includes(defaultLocale))
    throw new AlternanceOfferDomainError('defaultLocale is invalid.');
  const startDate = parseDate(input.startDate, 'startDate');
  const endDate =
    input.endDate === undefined ||
    input.endDate === null ||
    input.endDate === ''
      ? null
      : parseDate(input.endDate, 'endDate');
  if (endDate && endDate < startDate)
    throw new AlternanceOfferDomainError(
      'endDate must be on or after startDate.'
    );
  const location = opt(input.location, OFFER_LOCATION_MAX, 'location');
  const translations = normalizeTranslations(
    input.translations,
    defaultLocale,
    { title, description, location }
  );
  return {
    title,
    slug,
    description,
    contractType: input.contractType,
    startDate,
    endDate,
    location,
    skills: normalizeSkills(input.skills),
    defaultLocale,
    translations,
    status,
  };
}

export type AlternanceOfferPatchInput = Partial<
  Omit<AlternanceOfferInput, 'status'>
>;
export function normalizeAlternanceOfferPatch(
  input: AlternanceOfferPatchInput
): Partial<NormalizedAlternanceOfferInput> {
  const out: Partial<NormalizedAlternanceOfferInput> = {};
  if (input.title !== undefined)
    out.title = req(input.title, OFFER_TITLE_MAX, 'title');
  if (input.slug !== undefined) {
    const slug = normalizeSlug(req(input.slug, OFFER_SLUG_MAX, 'slug'));
    if (!slug)
      throw new AlternanceOfferDomainError(
        'slug must contain letters or numbers.'
      );
    out.slug = slug;
  }
  if (input.description !== undefined)
    out.description = req(
      input.description,
      OFFER_DESCRIPTION_MAX,
      'description'
    );
  if (input.contractType !== undefined) {
    if (!ALTERNANCE_CONTRACT_TYPES.includes(input.contractType))
      throw new AlternanceOfferDomainError('contractType is invalid.');
    out.contractType = input.contractType;
  }
  if (input.startDate !== undefined)
    out.startDate = parseDate(input.startDate, 'startDate');
  if (input.endDate !== undefined)
    out.endDate =
      input.endDate === null || input.endDate === ''
        ? null
        : parseDate(input.endDate, 'endDate');
  if (input.location !== undefined)
    out.location = opt(input.location, OFFER_LOCATION_MAX, 'location');
  if (input.skills !== undefined) out.skills = normalizeSkills(input.skills);
  if (input.defaultLocale !== undefined) {
    if (!OFFER_LOCALES.includes(input.defaultLocale))
      throw new AlternanceOfferDomainError('defaultLocale is invalid.');
    out.defaultLocale = input.defaultLocale;
  }
  if (input.translations !== undefined) {
    const by = new Map<OfferLocale, NormalizedOfferTranslation>();
    for (const t of input.translations) {
      if (!OFFER_LOCALES.includes(t.locale))
        throw new AlternanceOfferDomainError('translation locale is invalid.');
      by.set(t.locale, {
        locale: t.locale,
        title: req(t.title, OFFER_TITLE_MAX, `translations.${t.locale}.title`),
        description: req(
          t.description,
          OFFER_DESCRIPTION_MAX,
          `translations.${t.locale}.description`
        ),
        location: opt(
          t.location,
          OFFER_LOCATION_MAX,
          `translations.${t.locale}.location`
        ),
      });
    }
    out.translations = Array.from(by.values());
  }
  if (out.endDate && out.startDate && out.endDate < out.startDate)
    throw new AlternanceOfferDomainError(
      'endDate must be on or after startDate.'
    );
  return out;
}

export function assertCanPublishOffer(status: AlternanceOfferStatus): void {
  if (status === 'ARCHIVED')
    throw new AlternanceOfferDomainError(
      'Archived offers cannot be published.'
    );
}
