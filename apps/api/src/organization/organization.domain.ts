/**
 * Organization aggregate domain rules.
 *
 * Pure module: no Nest or Prisma imports. Enforces Sprint 4 Step 2 invariants
 * for the Organization catalog foundation. Persistence and HTTP concerns live in
 * the service/controller layers.
 */

export const ORGANIZATION_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'ARCHIVED',
] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const ORGANIZATION_TYPES = [
  'UNIVERSITY',
  'ALTERNANCE_COMPANY',
  'OTHER',
] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

export const ORGANIZATION_LOCALES = ['fr', 'en', 'ar'] as const;
export type OrganizationLocale = (typeof ORGANIZATION_LOCALES)[number];

export const ORGANIZATION_NAME_MAX_LENGTH = 200;
export const ORGANIZATION_DESCRIPTION_MAX_LENGTH = 5000;
export const ORGANIZATION_LOCATION_MAX_LENGTH = 200;
export const ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH = 320;
export const ORGANIZATION_WEBSITE_URL_MAX_LENGTH = 2048;
export const ORGANIZATION_ACCREDITATION_MAX_LENGTH = 200;
export const ORGANIZATION_ACCREDITATIONS_MAX_ITEMS = 50;
export const ORGANIZATION_SLUG_MAX_LENGTH = 120;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface OrganizationTranslationInput {
  locale: OrganizationLocale;
  name: string;
  description?: string | null;
}

export interface NormalizedOrganizationTranslation {
  locale: OrganizationLocale;
  name: string;
  description: string | null;
}

export interface OrganizationInput {
  name: string;
  slug: string;
  description?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  location?: string | null;
  accreditations?: string[];
  organizationType?: OrganizationType;
  defaultLocale?: OrganizationLocale;
  translations?: OrganizationTranslationInput[];
  status?: OrganizationStatus;
}

export interface NormalizedOrganizationInput {
  name: string;
  slug: string;
  description: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
  location: string | null;
  accreditations: string[];
  organizationType: OrganizationType;
  defaultLocale: OrganizationLocale;
  translations: NormalizedOrganizationTranslation[];
  status: OrganizationStatus;
}

export class OrganizationDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrganizationDomainError';
  }
}

export function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-/, '')
    .replace(/-$/, '');
}

function normalizeOptionalText(
  value: string | null | undefined,
  maxLength: number,
  field: string
): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > maxLength) {
    throw new OrganizationDomainError(
      `${field} must be at most ${maxLength} characters.`
    );
  }
  return trimmed;
}

function normalizeRequiredText(
  value: string,
  maxLength: number,
  field: string
): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new OrganizationDomainError(`${field} is required.`);
  }
  if (trimmed.length > maxLength) {
    throw new OrganizationDomainError(
      `${field} must be at most ${maxLength} characters.`
    );
  }
  return trimmed;
}

function normalizeWebsiteUrl(value: string | null | undefined): string | null {
  const normalized = normalizeOptionalText(
    value,
    ORGANIZATION_WEBSITE_URL_MAX_LENGTH,
    'websiteUrl'
  );
  if (normalized === null) return null;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new OrganizationDomainError('websiteUrl must be a valid URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new OrganizationDomainError('websiteUrl must use http or https.');
  }
  return parsed.toString();
}

function normalizeContactEmail(
  value: string | null | undefined
): string | null {
  const normalized = normalizeOptionalText(
    value,
    ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH,
    'contactEmail'
  );
  if (normalized === null) return null;
  const email = normalized.toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new OrganizationDomainError('contactEmail must be a valid email.');
  }
  return email;
}

function normalizeAccreditations(values: string[] | undefined): string[] {
  if (values === undefined) return [];
  if (!Array.isArray(values)) {
    throw new OrganizationDomainError('accreditations must be an array.');
  }
  if (values.length > ORGANIZATION_ACCREDITATIONS_MAX_ITEMS) {
    throw new OrganizationDomainError(
      `accreditations must have at most ${ORGANIZATION_ACCREDITATIONS_MAX_ITEMS} items.`
    );
  }
  const normalized = values.map((value, index) => {
    if (typeof value !== 'string') {
      throw new OrganizationDomainError(
        `accreditations[${index}] must be a string.`
      );
    }
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw new OrganizationDomainError(
        `accreditations[${index}] must not be empty.`
      );
    }
    if (trimmed.length > ORGANIZATION_ACCREDITATION_MAX_LENGTH) {
      throw new OrganizationDomainError(
        `accreditations[${index}] must be at most ${ORGANIZATION_ACCREDITATION_MAX_LENGTH} characters.`
      );
    }
    return trimmed;
  });
  return Array.from(new Set(normalized));
}

function normalizeOrganizationTranslations(
  translations: OrganizationTranslationInput[] | undefined,
  defaultLocale: OrganizationLocale,
  fallbackName: string,
  fallbackDescription: string | null
): NormalizedOrganizationTranslation[] {
  const byLocale = new Map<
    OrganizationLocale,
    NormalizedOrganizationTranslation
  >();

  for (const t of translations ?? []) {
    if (!ORGANIZATION_LOCALES.includes(t.locale)) {
      throw new OrganizationDomainError('translation locale is invalid.');
    }
    byLocale.set(t.locale, {
      locale: t.locale,
      name: normalizeRequiredText(
        t.name,
        ORGANIZATION_NAME_MAX_LENGTH,
        `translations.${t.locale}.name`
      ),
      description: normalizeOptionalText(
        t.description,
        ORGANIZATION_DESCRIPTION_MAX_LENGTH,
        `translations.${t.locale}.description`
      ),
    });
  }

  if (!byLocale.has(defaultLocale)) {
    byLocale.set(defaultLocale, {
      locale: defaultLocale,
      name: fallbackName,
      description: fallbackDescription,
    });
  }

  return ORGANIZATION_LOCALES.filter((l) => byLocale.has(l)).map((l) =>
    byLocale.get(l)!
  );
}

export function normalizeOrganizationInput(
  input: OrganizationInput
): NormalizedOrganizationInput {
  const name = normalizeRequiredText(
    input.name,
    ORGANIZATION_NAME_MAX_LENGTH,
    'name'
  );
  const rawSlug = normalizeRequiredText(
    input.slug,
    ORGANIZATION_SLUG_MAX_LENGTH,
    'slug'
  );
  const slug = normalizeSlug(rawSlug);
  if (slug.length === 0) {
    throw new OrganizationDomainError('slug must contain letters or numbers.');
  }
  if (slug.length > ORGANIZATION_SLUG_MAX_LENGTH) {
    throw new OrganizationDomainError(
      `slug must be at most ${ORGANIZATION_SLUG_MAX_LENGTH} characters.`
    );
  }
  if (!SLUG_PATTERN.test(slug)) {
    throw new OrganizationDomainError('slug format is invalid.');
  }

  const status = input.status ?? 'DRAFT';
  if (!ORGANIZATION_STATUSES.includes(status)) {
    throw new OrganizationDomainError('status is invalid.');
  }

  const organizationType = input.organizationType ?? 'UNIVERSITY';
  if (!ORGANIZATION_TYPES.includes(organizationType)) {
    throw new OrganizationDomainError('organizationType is invalid.');
  }

  const defaultLocale = input.defaultLocale ?? 'fr';
  if (!ORGANIZATION_LOCALES.includes(defaultLocale)) {
    throw new OrganizationDomainError('defaultLocale is invalid.');
  }

  const description = normalizeOptionalText(
    input.description,
    ORGANIZATION_DESCRIPTION_MAX_LENGTH,
    'description'
  );
  const translations = normalizeOrganizationTranslations(
    input.translations,
    defaultLocale,
    name,
    description
  );

  return {
    name,
    slug,
    description,
    contactEmail: normalizeContactEmail(input.contactEmail),
    websiteUrl: normalizeWebsiteUrl(input.websiteUrl),
    location: normalizeOptionalText(
      input.location,
      ORGANIZATION_LOCATION_MAX_LENGTH,
      'location'
    ),
    accreditations: normalizeAccreditations(input.accreditations),
    organizationType,
    defaultLocale,
    translations,
    status,
  };
}

export function assertCanPublish(status: OrganizationStatus): void {
  void status;
  // Draft and archived organizations may be published. Archived republication
  // is allowed by the approved Sprint 4 Step 4 scope.
}

export interface OrganizationPatchInput {
  name?: string;
  slug?: string;
  description?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  location?: string | null;
  accreditations?: string[];
  logoUploadId?: string | null;
  organizationType?: OrganizationType;
  defaultLocale?: OrganizationLocale;
  translations?: OrganizationTranslationInput[];
}

export interface NormalizedOrganizationPatch {
  name?: string;
  slug?: string;
  description?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  location?: string | null;
  accreditations?: string[];
  logoUploadId?: string | null;
  organizationType?: OrganizationType;
  defaultLocale?: OrganizationLocale;
  translations?: NormalizedOrganizationTranslation[];
}

export function normalizeOrganizationPatch(
  input: OrganizationPatchInput
): NormalizedOrganizationPatch {
  const patch: NormalizedOrganizationPatch = {};

  if (input.name !== undefined) {
    patch.name = normalizeRequiredText(
      input.name,
      ORGANIZATION_NAME_MAX_LENGTH,
      'name'
    );
  }

  if (input.slug !== undefined) {
    const rawSlug = normalizeRequiredText(
      input.slug,
      ORGANIZATION_SLUG_MAX_LENGTH,
      'slug'
    );
    const slug = normalizeSlug(rawSlug);
    if (slug.length === 0) {
      throw new OrganizationDomainError(
        'slug must contain letters or numbers.'
      );
    }
    if (slug.length > ORGANIZATION_SLUG_MAX_LENGTH) {
      throw new OrganizationDomainError(
        `slug must be at most ${ORGANIZATION_SLUG_MAX_LENGTH} characters.`
      );
    }
    if (!SLUG_PATTERN.test(slug)) {
      throw new OrganizationDomainError('slug format is invalid.');
    }
    patch.slug = slug;
  }

  if (input.description !== undefined) {
    patch.description = normalizeOptionalText(
      input.description,
      ORGANIZATION_DESCRIPTION_MAX_LENGTH,
      'description'
    );
  }
  if (input.contactEmail !== undefined) {
    patch.contactEmail = normalizeContactEmail(input.contactEmail);
  }
  if (input.websiteUrl !== undefined) {
    patch.websiteUrl = normalizeWebsiteUrl(input.websiteUrl);
  }
  if (input.location !== undefined) {
    patch.location = normalizeOptionalText(
      input.location,
      ORGANIZATION_LOCATION_MAX_LENGTH,
      'location'
    );
  }
  if (input.accreditations !== undefined) {
    patch.accreditations = normalizeAccreditations(input.accreditations);
  }
  if (input.logoUploadId !== undefined) {
    if (input.logoUploadId === null) {
      patch.logoUploadId = null;
    } else {
      const trimmed = input.logoUploadId.trim();
      patch.logoUploadId = trimmed.length === 0 ? null : trimmed;
    }
  }

  if (input.organizationType !== undefined) {
    if (!ORGANIZATION_TYPES.includes(input.organizationType)) {
      throw new OrganizationDomainError('organizationType is invalid.');
    }
    patch.organizationType = input.organizationType;
  }

  if (input.defaultLocale !== undefined) {
    if (!ORGANIZATION_LOCALES.includes(input.defaultLocale)) {
      throw new OrganizationDomainError('defaultLocale is invalid.');
    }
    patch.defaultLocale = input.defaultLocale;
  }

  if (input.translations !== undefined) {
    const byLocale = new Map<
      OrganizationLocale,
      NormalizedOrganizationTranslation
    >();
    for (const t of input.translations) {
      if (!ORGANIZATION_LOCALES.includes(t.locale)) {
        throw new OrganizationDomainError('translation locale is invalid.');
      }
      if (byLocale.has(t.locale)) {
        throw new OrganizationDomainError(
          `Duplicate translation locale: ${t.locale}.`
        );
      }
      byLocale.set(t.locale, {
        locale: t.locale,
        name: normalizeRequiredText(
          t.name,
          ORGANIZATION_NAME_MAX_LENGTH,
          `translations.${t.locale}.name`
        ),
        description: normalizeOptionalText(
          t.description,
          ORGANIZATION_DESCRIPTION_MAX_LENGTH,
          `translations.${t.locale}.description`
        ),
      });
    }
    patch.translations = Array.from(byLocale.values());
  }

  return patch;
}
