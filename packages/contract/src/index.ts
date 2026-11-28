export interface Student {
  id: string;
  email: string;
  address: string;
  confirmed: boolean;
}

export interface Credentials {
  password: string;
}

export interface SessionToken {
  accessToken: string;
  refreshToken: string;
}

// =============================================================================
// Client-facing domain contracts (mirror the API's verified surface)
// ==============================================================================

/**
 * The account roles the API can return. Mirrors the Prisma `Role` enum
 * in apps/api/prisma/schema.prisma — keep both in sync.
 */
export type Role =
  | 'STUDENT'
  | 'UNIVERSITY_EMPLOYEE'
  | 'ADVISER'
  | 'SUB_ADMINISTRATOR'
  | 'PLATFORM_STAFF'
  | 'SUPER_ADMINISTRATOR';

/**
 * The safe account representation returned by /auth/register and
 * /accounts/me: identical to the Account model except that
 * `passwordHash` is never included. Date fields are ISO strings (JSON
 * transport).
 */
export interface AccountResponse {
  id: string;
  email: string;
  role: Role;
  isVerified: boolean;
  isBanned: boolean;
  bannedAt: string | null;
  bannedUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Access + refresh pair plus the access-token lifetime in seconds. */
export interface AuthTokens extends SessionToken {
  expiresIn: number;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Confirmation payload for POST /auth/register. The token is present in
 * development and test so the direct confirmation step remains available;
 * production sends it by mail and omits it from the response.
 */
export interface RegistrationConfirmation {
  token?: string;
  expiresAt: string;
}

/**
 * POST /auth/register — creates an inactive account and returns its
 * confirmation token. No session is issued until the address is confirmed.
 */
export interface RegisterResponse {
  account: AccountResponse;
  confirmation: RegistrationConfirmation;
}

/** GET /confirmation-token/verify */
export interface VerifyEmailResponse {
  verified: boolean;
}

/** POST /confirmation-token/resend — public, always generic. */
export interface ResendConfirmationRequest {
  email: string;
}

export interface ResendConfirmationResponse {
  message: string;
}

/** POST /auth/login */
export type LoginResponse = AuthTokens;

/**
 * POST /auth/change-password — authenticated. The account id comes
 * from the access token, never the body. Returns 401 with the uniform
 * message when the current password is wrong; 400 when the new
 * password violates policy.
 */
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  success: boolean;
}

/**
 * POST /auth/change-email — authenticated. Updates the account email,
 * resets isVerified, and delivers a fresh confirmation token to the
 * NEW address. The response is the generic anti-enumeration message.
 */
export interface ChangeEmailRequest {
  newEmail: string;
}

export interface ChangeEmailResponse {
  message: string;
}

/** One education entry of the structured profile curriculum. */
export interface CurriculumEntry {
  institution: string;
  degree: string;
  field?: string;
  startYear?: number;
  endYear?: number;
}

/** Metadata of an upload attached to a profile document slot. */
export interface ProfileDocument {
  id: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

/** GET /profile — the owned profile of the authenticated account. */
export interface ProfileResponse {
  id: string;
  accountId: string;
  firstName: string;
  lastName: string;
  diploma?: string;
  university?: string;
  nationality?: string;
  studyLevel?: string;
  /** Maximum annual budget in Tunisian Dinar. */
  maxBudgetTnd?: number;
  interests: string[];
  skills: string[];
  links: string[];
  curriculum?: CurriculumEntry[];
  photo?: ProfileDocument;
  cv?: ProfileDocument;
  /** Custom cover colour, or undefined when the brand gradient is used. */
  bannerColor?: string;
  /** Attached diploma file; separate from the `diploma` display label. */
  diplomaDocument?: ProfileDocument;
  /** Attached certification files, in attachment order. */
  certifications: ProfileDocument[];
  createdAt: string;
  updatedAt: string;
}

/** POST /profile — mirrors CreateProfileDto validation bounds. */
export interface CreateProfileRequest {
  firstName: string;
  lastName: string;
  diploma?: string;
  university?: string;
  nationality?: string;
  studyLevel?: string;
  maxBudgetTnd?: number;
  interests?: string[];
  skills?: string[];
  links?: string[];
  curriculum?: CurriculumEntry[];
  photoUploadId?: string | null;
  cvUploadId?: string | null;
  diplomaUploadId?: string | null;
  certificationUploadIds?: string[];
  bannerColor?: string | null;
}

/** PATCH /profile — all fields optional (patch semantics). */
export type UpdateProfileRequest = Partial<CreateProfileRequest>;

/** Slot selected at upload time. Mirrors the Prisma `UploadPurpose`. */
export type UploadPurpose =
  | 'GENERAL'
  | 'PROFILE_PHOTO'
  | 'PROFILE_CV'
  | 'VERIFICATION_IDENTITY'
  | 'VERIFICATION_DIPLOMA'
  | 'ORGANIZATION_LOGO';

/** Metadata row of one stored upload (never includes its path). */
export interface UploadResponse {
  id: string;
  accountId: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  size: number;
  checksum?: string | null;
  purpose: UploadPurpose;
  createdAt: string;
}

/** GET /uploads/:key/signed-access — provider-issued pre-signed URL payload. */
export interface UploadSignedAccessResponse {
  id: string;
  accountId: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  size: number;
  checksum?: string | null;
  purpose: UploadPurpose;
  downloadUrl: string;
  expiresAt: string;
}

// =============================================================================
// Verification request contracts
// =============================================================================

/** Persisted state keys of fig:r2_state_verification. */
export type VerificationState =
  'pending' | 'approved' | 'rejected' | 'exhausted';

/**
 * Exact descriptive labels of the figure. This is the single client-facing
 * vocabulary; the API returns the matching value in `stateLabel`.
 */
export const VERIFICATION_STATE_LABELS: Readonly<
  Record<VerificationState, string>
> = {
  pending: 'pending - awaiting review',
  approved: 'approved - verified profile derived',
  rejected: 'rejected - attempt 1 or 2',
  exhausted: 'rejected - attempt 3, terminal',
};

/** POST /verification/requests — the two required evidence slots. */
export interface CreateVerificationRequest {
  identityUploadId: string;
  diplomaUploadId: string;
}

/** POST /verification/requests/:id/submit — replacement evidence. */
export type SubmitVerificationRequest = CreateVerificationRequest;

/** Response shared by create and submit. Dates are ISO strings on the wire. */
export interface VerificationRequestResponse {
  id: string;
  correlationId: string;
  studentId: string;
  state: VerificationState;
  stateLabel: string;
  attemptCount: number;
  identityUploadId: string;
  diplomaUploadId: string;
  createdAt: string;
  updatedAt: string;
}

// =============================================================================
// Verification evidence and advisory duplicate contracts
// =============================================================================

/** Deterministic slot names; the figure labels above remain unchanged. */
export type VerificationEvidenceSlot = 'IDENTITY' | 'DIPLOMA';

/** One severity is enough for the advisory flag; future severities can be added. */
export type DuplicateSeverity = 'WARNING';

/**
 * A checksum match is advisory only: it never blocks submission, changes the
 * request state or consumes an additional attempt.
 */
export interface VerificationDuplicateFlagResponse {
  slot: VerificationEvidenceSlot;
  severity: DuplicateSeverity;
  matchedUploadId: string;
  createdAt: string;
}

/** Immutable evidence snapshot attached to one submission attempt. */
export interface VerificationEvidenceResponse {
  attemptNumber: number;
  slot: VerificationEvidenceSlot;
  uploadId: string;
  /** Reviewer-visible file metadata; storage keys are deliberately omitted. */
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  flags: readonly VerificationDuplicateFlagResponse[];
}

/**
 * Student-facing flag. The matched upload id is deliberately absent: it can
 * belong to another account and is reserved for the reviewer view.
 */
export interface StudentVerificationDuplicateFlagResponse {
  slot: VerificationEvidenceSlot;
  severity: DuplicateSeverity;
  createdAt: string;
}

/** Student-facing evidence snapshot. */
export interface StudentVerificationEvidenceResponse {
  attemptNumber: number;
  slot: VerificationEvidenceSlot;
  uploadId: string;
  createdAt: string;
  flags: readonly StudentVerificationDuplicateFlagResponse[];
}

/** General rejection categories; free text supplies the specific detail. */
export type VerificationRejectionCategory =
  | 'DOCUMENT_QUALITY'
  | 'DOCUMENT_MISMATCH'
  | 'EVIDENCE_INCOMPLETE'
  | 'ELIGIBILITY_NOT_MET'
  | 'SUSPECTED_DUPLICATE'
  | 'OTHER';

export const VERIFICATION_REJECTION_CATEGORIES: readonly VerificationRejectionCategory[] =
  [
    'DOCUMENT_QUALITY',
    'DOCUMENT_MISMATCH',
    'EVIDENCE_INCOMPLETE',
    'ELIGIBILITY_NOT_MET',
    'SUSPECTED_DUPLICATE',
    'OTHER',
  ];

export const VERIFICATION_REJECTION_CATEGORY_LABELS: Readonly<
  Record<VerificationRejectionCategory, string>
> = {
  DOCUMENT_QUALITY: 'Document quality',
  DOCUMENT_MISMATCH: 'Document details do not match',
  EVIDENCE_INCOMPLETE: 'Evidence incomplete',
  ELIGIBILITY_NOT_MET: 'Eligibility requirement not met',
  SUSPECTED_DUPLICATE: 'Suspected duplicate document',
  OTHER: 'Other reason',
};

/** Structured reason shown to the student only when the request is rejected. */
export interface VerificationRejectionReason {
  category: VerificationRejectionCategory;
  detail: string;
}

/** GET /verification/requests/me/status — server-owned status projection. */
export interface VerificationStatusResponse extends VerificationRequestResponse {
  evidence: readonly StudentVerificationEvidenceResponse[];
  rejectionReason: VerificationRejectionReason | null;
}

// =============================================================================
// Review contracts
// =============================================================================

/** Only the two terminal outcomes of a pending review are accepted. */
export type VerificationDecision = 'approved' | 'rejected';

/**
 * POST /verification/review/:id/decision.
 * `reason` is required for rejection and forbidden on approval.
 */
export interface DecideVerificationRequest {
  decision: VerificationDecision;
  reason?: VerificationRejectionReason;
}

/**
 * Reviewer queue item. Unlike the student view, flags retain matchedUploadId:
 * the reviewer must be able to identify the compared file.
 */
export interface VerificationReviewQueueItem extends VerificationRequestResponse {
  evidence: readonly VerificationEvidenceResponse[];
}

// =============================================================================
// Verification notification contracts
// =============================================================================

export type VerificationNotificationType = 'APPROVED' | 'REJECTED';

/**
 * Durable in-app outcome message. The stored row is the UI source of truth;
 * mail is a secondary channel built from the same content.
 */
export interface VerificationNotificationResponse {
  id: string;
  requestId: string;
  correlationId: string;
  type: VerificationNotificationType;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface VerificationNotificationUnreadCountResponse {
  count: number;
}

export interface MarkAllNotificationsReadResponse {
  updated: number;
}

// =============================================================================
// Audit contracts
// =============================================================================

/** Actor class in the pseudonymous append-only transition history. */
export type AuditActorKind = 'STUDENT' | 'REVIEWER' | 'SYSTEM';

/** State-machine event recorded by an audit row. */
export type AuditTransition = 'submit' | 'approve' | 'reject';

/** The figure's initial pseudo-state plus the four persisted states. */
export type VerificationAuditOrigin = 'no_request' | VerificationState;

/**
 * Append-only transition record. `actorRef` is a stable pseudonym; no account
 * identifier, e-mail address, rejection detail or matched upload id appears.
 */
export interface VerificationAuditEventResponse {
  id: string;
  requestId: string;
  correlationId: string;
  actorRef: string;
  actorKind: AuditActorKind;
  transition: AuditTransition;
  fromState: VerificationAuditOrigin | null;
  toState: VerificationState;
  createdAt: string;
}

/**
 * Exact allowlist for an audit export. Anything outside this list is refused
 * by the API boundary before serialization.
 */
export const AUDIT_EXPORT_FIELDS = [
  'id',
  'requestId',
  'correlationId',
  'actorRef',
  'actorKind',
  'transition',
  'fromState',
  'toState',
  'createdAt',
] as const satisfies readonly (keyof VerificationAuditEventResponse)[];

/** Wire shape of one allowlisted audit export row. */
export type VerificationAuditExportRecord = Pick<
  VerificationAuditEventResponse,
  (typeof AUDIT_EXPORT_FIELDS)[number]
>;

// =============================================================================
// Organization catalog contracts (Sprint 4 foundation)
// =============================================================================

/** Publication state for an organization showcase. */
export type OrganizationStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

/** Partner/organization category. */
export type OrganizationType = 'UNIVERSITY' | 'ALTERNANCE_COMPANY' | 'OTHER';

/** Localized organization showcase content. */
export interface OrganizationTranslationResponse {
  locale: ProgramLocale;
  name: string;
  description: string | null;
}

/** Public/internal organization representation. Logo URL resolution is a later step. */
export interface OrganizationResponse {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
  location: string | null;
  accreditations: string[];
  organizationType: OrganizationType;
  defaultLocale: ProgramLocale;
  translations: OrganizationTranslationResponse[];
  status: OrganizationStatus;
  logoUploadId: string | null;
  createdByAccountId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Organization-scoped membership role (E2-US2 foundation). */
export type OrganizationMembershipRole =
  'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER';

/** Organization-scoped membership lifecycle status. */
export type OrganizationMembershipStatus =
  'ACTIVE' | 'REVOKED' | 'PENDING_PLATFORM_VALIDATION';

/** Privileged organization membership representation. */
export interface OrganizationMembershipResponse {
  id: string;
  organizationId: string;
  accountId: string;
  role: OrganizationMembershipRole;
  status: OrganizationMembershipStatus;
  createdByAccountId: string;
  createdAt: string;
  updatedAt: string;
}

/** Organization invitation lifecycle status (E2-US2). */
export type OrganizationInvitationStatus =
  'PENDING' | 'ACCEPTED_PENDING_APPROVAL' | 'APPROVED' | 'REVOKED';

/** Privileged organization invitation representation. */
export interface OrganizationInvitationResponse {
  id: string;
  organizationId: string;
  email: string;
  role: OrganizationMembershipRole;
  status: OrganizationInvitationStatus;
  expiresAt: string;
  createdByAccountId: string;
  acceptedByAccountId: string | null;
  approvedByAccountId: string | null;
  revokedAt: string | null;
  acceptedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationInvitationRequest {
  email: string;
  role: OrganizationMembershipRole;
}

export interface CreateOrganizationInvitationResponse {
  invitation: OrganizationInvitationResponse;
  token: string;
}

export interface AcceptOrganizationInvitationRequest {
  token: string;
}

/** Public published organization representation for showcase discovery. */
export interface PublicOrganizationResponse {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
  location: string | null;
  accreditations: string[];
  organizationType: OrganizationType;
  defaultLocale: ProgramLocale;
  translations: OrganizationTranslationResponse[];
  status: 'PUBLISHED';
  logoUrl: string | null;
  publishedAt: string | null;
}

export interface PublicOrganizationListResponse {
  data: PublicOrganizationResponse[];
  total: number;
  limit: number;
  offset: number;
}

/** Privileged organization list response (includes all statuses). */
export interface OrganizationListResponse {
  data: OrganizationResponse[];
  total: number;
  limit: number;
  offset: number;
}

/** Publication state for an academic program (E3-US1 foundation). */
export type ProgramStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

/** Supported program content locales. */
export type ProgramLocale = 'fr' | 'en' | 'ar';

/** Localized program content. */
export interface ProgramTranslationResponse {
  locale: ProgramLocale;
  title: string;
  description: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
}

/** Privileged program representation. */
export interface ProgramResponse {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  description: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
  teachingLanguage: string;
  defaultLocale: ProgramLocale;
  translations: ProgramTranslationResponse[];
  tuitionFeeAmount: string | null;
  tuitionFeeCurrency: string | null;
  applicationDeadline: string;
  status: ProgramStatus;
  createdByAccountId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Public published program representation. */
export interface PublicProgramResponse {
  id: string;
  organizationId: string;
  organizationSlug: string;
  title: string;
  slug: string;
  description: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
  teachingLanguage: string;
  defaultLocale: ProgramLocale;
  translations: ProgramTranslationResponse[];
  tuitionFeeAmount: string | null;
  tuitionFeeCurrency: string | null;
  applicationDeadline: string;
  status: ProgramStatus;
  publishedAt: string | null;
  isOpen: boolean;
}

/** Bounded public program list response. */
export interface PublicProgramListResponse {
  data: PublicProgramResponse[];
  total: number;
  limit: number;
  offset: number;
}

/** Privileged organization-scoped program list response. */
export interface ProgramListResponse {
  data: ProgramResponse[];
  total: number;
  limit: number;
  offset: number;
}

/** Server-side publication readiness result. */
export interface ProgramPublicationReadinessResponse {
  ready: boolean;
  errors: string[];
}

// =============================================================================
// Sprint 5 — Offers, Scholarships, Search, Favorites, Recommendations
// =============================================================================

export type AlternanceOfferStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type AlternanceContractType =
  'APPRENTICESHIP' | 'INTERNSHIP' | 'PROFESSIONAL_CONTRACT' | 'OTHER';
export type ScholarshipStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type FavoriteTargetType =
  'PROGRAM' | 'ORGANIZATION' | 'ALTERNANCE_OFFER' | 'SCHOLARSHIP';

export interface AlternanceOfferTranslationResponse {
  locale: ProgramLocale;
  title: string;
  description: string;
  location: string | null;
}

export interface AlternanceOfferResponse {
  id: string;
  organizationId: string;
  slug: string;
  title: string;
  description: string;
  contractType: AlternanceContractType;
  startDate: string;
  endDate: string | null;
  location: string | null;
  skills: string[];
  status: AlternanceOfferStatus;
  defaultLocale: ProgramLocale;
  translations: AlternanceOfferTranslationResponse[];
  createdByAccountId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAlternanceOfferResponse {
  id: string;
  organizationId: string;
  organizationSlug: string;
  slug: string;
  title: string;
  description: string;
  contractType: AlternanceContractType;
  startDate: string;
  endDate: string | null;
  location: string | null;
  skills: string[];
  status: 'PUBLISHED';
  defaultLocale: ProgramLocale;
  translations: AlternanceOfferTranslationResponse[];
  publishedAt: string | null;
  isOpen: boolean;
}

export interface AlternanceOfferListResponse {
  data: AlternanceOfferResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface PublicAlternanceOfferListResponse {
  data: PublicAlternanceOfferResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface ScholarshipTranslationResponse {
  locale: ProgramLocale;
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount: string | null;
  coverage: string | null;
}

export interface ScholarshipResponse {
  id: string;
  organizationId: string | null;
  slug: string;
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount: string | null;
  coverage: string | null;
  currency: string | null;
  openingDate: string | null;
  closingDate: string | null;
  isExternal: boolean;
  externalUrl: string | null;
  status: ScholarshipStatus;
  defaultLocale: ProgramLocale;
  translations: ScholarshipTranslationResponse[];
  createdByAccountId: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicScholarshipResponse {
  id: string;
  organizationId: string | null;
  organizationSlug: string | null;
  slug: string;
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount: string | null;
  coverage: string | null;
  currency: string | null;
  openingDate: string | null;
  closingDate: string | null;
  isExternal: boolean;
  externalUrl: string | null;
  status: 'PUBLISHED';
  defaultLocale: ProgramLocale;
  translations: ScholarshipTranslationResponse[];
  publishedAt: string | null;
  isOpen: boolean;
}

export interface ScholarshipListResponse {
  data: ScholarshipResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface PublicScholarshipListResponse {
  data: PublicScholarshipResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface FavoriteResponse {
  id: string;
  accountId: string;
  targetType: FavoriteTargetType;
  targetId: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface FavoriteListResponse {
  data: FavoriteResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface FavoriteDeltaResponse {
  data: FavoriteResponse[];
  nextSince: string;
}

export interface ResolvedFavoriteResponse {
  favoriteId: string;
  targetType: FavoriteTargetType;
  targetId: string;
  name: string | null;
  href: string | null;
  available: boolean;
}

export interface ResolveFavoritesResponse {
  data: ResolvedFavoriteResponse[];
}

export interface ProgramSearchFilters {
  q?: string;
  field?: string;
  level?: string;
  degree?: string;
  city?: string;
  language?: string;
  minPrice?: string;
  maxPrice?: string;
  deadlineBefore?: string;
  deadlineAfter?: string;
}

export interface ProgramSearchResponse {
  data: PublicProgramResponse[];
  nextCursor: string | null;
  limit: number;
}

export interface RecommendationReason {
  criterion: string;
  weight: number;
  contribution: number;
  matched: boolean;
  reason: string;
}

export interface ProgramRecommendationResponse {
  program: PublicProgramResponse;
  score: number;
  reasons: RecommendationReason[];
  incompleteProfile: string[];
}

export interface RecommendationListResponse {
  data: ProgramRecommendationResponse[];
  generatedAt: string;
}
