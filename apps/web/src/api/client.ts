// Typed API client for the S.I.T backend, consumed over same-origin
// `/api` (proxied to the API in development; reverse-proxied in
// production). Every route path is verified against apps/api source.
import type {
  AccountResponse,
  ChangeEmailRequest,
  ChangeEmailResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
  CreateProfileRequest,
  CreateVerificationRequest,
  DecideVerificationRequest,
  LoginRequest,
  LoginResponse,
  ProfileResponse,
  RegisterRequest,
  RegisterResponse,
  ResendConfirmationRequest,
  ResendConfirmationResponse,
  SubmitVerificationRequest,
  UpdateProfileRequest,
  AcceptOrganizationInvitationRequest,
  CreateOrganizationInvitationRequest,
  CreateOrganizationInvitationResponse,
  OrganizationInvitationResponse,
  OrganizationListResponse,
  OrganizationMembershipResponse,
  OrganizationResponse,
  ProgramListResponse,
  ProgramPublicationReadinessResponse,
  ProgramResponse,
  PublicOrganizationListResponse,
  PublicOrganizationResponse,
  PublicProgramListResponse,
  PublicProgramResponse,
  UploadPurpose,
  UploadResponse,
  UploadSignedAccessResponse,
  VerificationNotificationResponse,
  VerificationNotificationUnreadCountResponse,
  MarkAllNotificationsReadResponse,
  VerificationRequestResponse,
  VerificationReviewQueueItem,
  VerificationStatusResponse,
  VerifyEmailResponse,
  PublicAlternanceOfferResponse,
  PublicAlternanceOfferListResponse,
  PublicScholarshipResponse,
  PublicScholarshipListResponse,
  ProgramSearchResponse,
  FavoriteResponse,
  FavoriteListResponse,
  FavoriteDeltaResponse,
  ResolveFavoritesResponse,
  RecommendationListResponse,
  AlternanceOfferResponse,
  AlternanceOfferListResponse,
  ScholarshipResponse,
  ScholarshipListResponse,
} from '@sit/contract';

const API_BASE = '/api';

/** Shape of the API's uniform error envelope (see AllExceptionsFilter). */
export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
}

/** Normalized error carrying every message the API sent back. */
export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];

  constructor(status: number, messages: string[]) {
    super(messages.join(' '));
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
  }
}

interface RequestOptions {
  method?: string;
  /** JSON-serializable body (ignored when formData is supplied). */
  body?: unknown;
  /** Bearer token to attach to the Authorization header. */
  token?: string;
  /** Multipart payload sent verbatim (Content-Type set by the browser). */
  formData?: FormData;
}

async function request<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body:
      options.formData ??
      (options.body === undefined ? undefined : JSON.stringify(options.body)),
  });

  // 204 has no body to parse.
  if (response.status === 204) {
    return undefined as T;
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON body: keep the null payload and depend on the status code.
  }

  if (!response.ok) {
    const body = payload as Partial<ApiErrorBody> | null;
    const raw = body?.message;
    const messages = Array.isArray(raw)
      ? raw
      : raw
        ? [raw]
        : [`Request failed with status ${response.status}.`];
    throw new ApiError(response.status, messages);
  }

  return payload as T;
}

/**
 * Fetches raw bytes from either a relative API path or an absolute
 * provider URL. The pre-signed URL needs no Authorization header; the
 * browser cannot send one reliably to an <img>, which is why the object
 * is fetched as a Blob and turned into an object URL by the caller.
 */
async function requestBlob(path: string, token?: string): Promise<Blob> {
  const url = /^https?:\/\//.test(path) ? path : `${API_BASE}${path}`;
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      // Non-JSON error body: fall back to the status code.
    }
    const body = payload as Partial<ApiErrorBody> | null;
    const raw = body?.message;
    const messages = Array.isArray(raw)
      ? raw
      : raw
        ? [raw]
        : [`Request failed with status ${response.status}.`];
    throw new ApiError(response.status, messages);
  }

  return response.blob();
}

// ---------------------------------------------------------------------------
// Endpoint wrappers — one per verified API route.
// ---------------------------------------------------------------------------

export interface HealthResponse {
  status: string;
}

export const getHealth = () => request<HealthResponse>('/health');

export const register = (dto: RegisterRequest) =>
  request<RegisterResponse>('/auth/register', { method: 'POST', body: dto });

export const verifyEmail = (token: string) =>
  request<VerifyEmailResponse>(
    `/confirmation-token/verify?token=${encodeURIComponent(token)}`
  );

export const resendConfirmation = (dto: ResendConfirmationRequest) =>
  request<ResendConfirmationResponse>('/confirmation-token/resend', {
    method: 'POST',
    body: dto,
  });

export const login = (dto: LoginRequest) =>
  request<LoginResponse>('/auth/login', { method: 'POST', body: dto });

export const logout = (token: string, refreshToken: string) =>
  request<void>('/auth/logout', {
    method: 'POST',
    body: { refreshToken },
    token,
  });

export const changePassword = (token: string, dto: ChangePasswordRequest) =>
  request<ChangePasswordResponse>('/auth/change-password', {
    method: 'POST',
    body: dto,
    token,
  });

export const changeEmail = (token: string, dto: ChangeEmailRequest) =>
  request<ChangeEmailResponse>('/auth/change-email', {
    method: 'POST',
    body: dto,
    token,
  });

export const getMe = (token: string) =>
  request<AccountResponse>('/accounts/me', { token });

export const getProfile = (token: string) =>
  request<ProfileResponse>('/profile', { token });

export const createProfile = (token: string, dto: CreateProfileRequest) =>
  request<ProfileResponse>('/profile', { method: 'POST', body: dto, token });

export const updateProfile = (token: string, dto: UpdateProfileRequest) =>
  request<ProfileResponse>('/profile', { method: 'PATCH', body: dto, token });

export const listUploads = (token: string) =>
  request<UploadResponse[]>('/upload', { token });

export const uploadFile = (
  token: string,
  file: File,
  purpose: UploadPurpose = 'GENERAL'
) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('purpose', purpose);
  return request<UploadResponse>('/upload', {
    method: 'POST',
    formData,
    token,
  });
};

export const deleteUpload = (token: string, storageKey: string) =>
  request<void>(`/upload/${encodeURI(storageKey)}`, {
    method: 'DELETE',
    token,
  });

export const downloadUpload = async (token: string, storageKey: string) => {
  // The API authorizes the request and returns a provider-issued URL.
  // Bytes then come straight from the object store; no session credential
  // is attached to that second request.
  const access = await request<UploadSignedAccessResponse>(
    `/upload/${encodeURI(storageKey)}/signed-access`,
    { method: 'GET', token }
  );
  return requestBlob(access.downloadUrl);
};

export const getSignedAccess = (token: string, storageKey: string) =>
  request<UploadSignedAccessResponse>(
    `/upload/${encodeURI(storageKey)}/signed-access`,
    { token }
  );

// ---------------------------------------------------------------------------
// Verification, review and notification wrappers (Sprint 3, steps 5–7).
// ---------------------------------------------------------------------------

export const createVerificationRequest = (
  token: string,
  dto: CreateVerificationRequest
) =>
  request<VerificationRequestResponse>('/verification/requests', {
    method: 'POST',
    body: dto,
    token,
  });

export const submitVerificationRequest = (
  token: string,
  id: string,
  dto: SubmitVerificationRequest
) =>
  request<VerificationRequestResponse>(
    `/verification/requests/${encodeURIComponent(id)}/submit`,
    { method: 'POST', body: dto, token }
  );

export const getMyVerificationStatus = (token: string) =>
  request<VerificationStatusResponse>('/verification/requests/me/status', {
    token,
  });

export const getVerificationReviewQueue = (token: string) =>
  request<VerificationReviewQueueItem[]>('/verification/review/queue', {
    token,
  });

export const decideVerification = (
  token: string,
  id: string,
  dto: DecideVerificationRequest
) =>
  request<VerificationRequestResponse>(
    `/verification/review/${encodeURIComponent(id)}/decision`,
    { method: 'POST', body: dto, token }
  );

/** Reviewer-only evidence access; the API re-checks role and request state. */
export const getReviewEvidenceAccess = (
  token: string,
  requestId: string,
  uploadId: string
) =>
  request<UploadSignedAccessResponse>(
    `/verification/review/${encodeURIComponent(requestId)}/evidence/${encodeURIComponent(uploadId)}/content`,
    { token }
  );

export const downloadReviewEvidence = async (
  token: string,
  requestId: string,
  uploadId: string
) => {
  const access = await getReviewEvidenceAccess(token, requestId, uploadId);
  // The provider URL is bearer-protected for a short window; never attach the
  // session token to the object-store request.
  return requestBlob(access.downloadUrl);
};

export const getMyVerificationNotifications = (token: string) =>
  request<VerificationNotificationResponse[]>(
    '/verification/notifications/me',
    { token }
  );

export const getMyVerificationUnreadCount = (token: string) =>
  request<VerificationNotificationUnreadCountResponse>(
    '/verification/notifications/me/unread-count',
    { token }
  );

export const markVerificationNotificationRead = (token: string, id: string) =>
  request<VerificationNotificationResponse>(
    `/verification/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH', token }
  );

export const markAllVerificationNotificationsRead = (token: string) =>
  request<MarkAllNotificationsReadResponse>(
    '/verification/notifications/read-all',
    { method: 'POST', token }
  );

// ---------------------------------------------------------------------------
// Public discovery wrappers (Sprint 4, public read-only).
// ---------------------------------------------------------------------------

export interface PublicOrganizationListParams {
  limit?: number;
  offset?: number;
}

export interface PublicProgramListParams {
  limit?: number;
  offset?: number;
  field?: string;
  level?: string;
  degree?: string;
}

function withQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const listPublicOrganizations = (
  params: PublicOrganizationListParams = {}
) =>
  request<PublicOrganizationListResponse>(
    withQuery('/public/organizations', {
      limit: params.limit,
      offset: params.offset,
    })
  );

export const getPublicOrganization = (slug: string) =>
  request<PublicOrganizationResponse>(
    `/public/organizations/${encodeURIComponent(slug)}`
  );

export const listPublicPrograms = (
  organizationSlug: string,
  params: PublicProgramListParams = {}
) =>
  request<PublicProgramListResponse>(
    withQuery(
      `/public/organizations/${encodeURIComponent(organizationSlug)}/programs`,
      {
        limit: params.limit,
        offset: params.offset,
        field: params.field,
        level: params.level,
        degree: params.degree,
      }
    )
  );

export const getPublicProgram = (
  organizationSlug: string,
  programSlug: string
) =>
  request<PublicProgramResponse>(
    `/public/organizations/${encodeURIComponent(organizationSlug)}/programs/${encodeURIComponent(programSlug)}`
  );

// ---------------------------------------------------------------------------
// Privileged organization management (Sprint 4 Step 13, platform roles).
// ---------------------------------------------------------------------------

export interface OrganizationListParams {
  limit?: number;
  offset?: number;
}

export interface OrganizationTranslationRequest {
  locale: 'fr' | 'en' | 'ar';
  name: string;
  description?: string | null;
}

export interface CreateOrganizationRequest {
  name: string;
  slug?: string;
  description?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  location?: string | null;
  accreditations?: string[];
  organizationType?: 'UNIVERSITY' | 'ALTERNANCE_COMPANY' | 'OTHER';
  logoUploadId?: string | null;
  defaultLocale?: 'fr' | 'en' | 'ar';
  translations?: OrganizationTranslationRequest[];
}

export type UpdateOrganizationRequest = Partial<CreateOrganizationRequest>;

export const listOrganizations = (
  token: string,
  params: OrganizationListParams = {}
) =>
  request<OrganizationListResponse>(
    withQuery('/organizations', { limit: params.limit, offset: params.offset }),
    { token }
  );

export const getOrganizationById = (token: string, id: string) =>
  request<OrganizationResponse>(`/organizations/${encodeURIComponent(id)}`, {
    token,
  });

export const getOrganizationBySlug = (token: string, slug: string) =>
  request<OrganizationResponse>(
    `/organizations/by-slug/${encodeURIComponent(slug)}`,
    {
      token,
    }
  );

export const createOrganization = (
  token: string,
  dto: CreateOrganizationRequest
) =>
  request<OrganizationResponse>('/organizations', {
    method: 'POST',
    body: dto,
    token,
  });

export const updateOrganization = (
  token: string,
  id: string,
  dto: UpdateOrganizationRequest
) =>
  request<OrganizationResponse>(`/organizations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: dto,
    token,
  });

export const publishOrganization = (token: string, id: string) =>
  request<OrganizationResponse>(
    `/organizations/${encodeURIComponent(id)}/publish`,
    {
      method: 'POST',
      token,
    }
  );

export const archiveOrganization = (token: string, id: string) =>
  request<OrganizationResponse>(
    `/organizations/${encodeURIComponent(id)}/archive`,
    {
      method: 'POST',
      token,
    }
  );

// ---------------------------------------------------------------------------
// Privileged organization memberships/invitations (Sprint 4 Step 14).
// ---------------------------------------------------------------------------

export interface AssignOrganizationMembershipRequest {
  accountId: string;
  role: 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER';
}

export interface UpdateOrganizationMembershipRequest {
  role?: 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER';
  status?: 'ACTIVE' | 'REVOKED';
}

export interface EligibleOrganizationMemberAccount {
  accountId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

export const listOrganizationMemberships = (
  token: string,
  organizationId: string
) =>
  request<OrganizationMembershipResponse[]>(
    `/organizations/${encodeURIComponent(organizationId)}/memberships`,
    { token }
  );

export const listEligibleOrganizationMemberAccounts = (
  token: string,
  organizationId: string
) =>
  request<EligibleOrganizationMemberAccount[]>(
    `/organizations/${encodeURIComponent(organizationId)}/memberships/eligible-accounts`,
    { token }
  );

export const assignOrganizationMembership = (
  token: string,
  organizationId: string,
  dto: AssignOrganizationMembershipRequest
) =>
  request<OrganizationMembershipResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/memberships`,
    { method: 'POST', body: dto, token }
  );

export const updateOrganizationMembership = (
  token: string,
  organizationId: string,
  membershipId: string,
  dto: UpdateOrganizationMembershipRequest
) =>
  request<OrganizationMembershipResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/memberships/${encodeURIComponent(membershipId)}`,
    { method: 'PATCH', body: dto, token }
  );

export const listOrganizationInvitations = (
  token: string,
  organizationId: string
) =>
  request<OrganizationInvitationResponse[]>(
    `/organizations/${encodeURIComponent(organizationId)}/invitations`,
    { token }
  );

export const createOrganizationInvitation = (
  token: string,
  organizationId: string,
  dto: CreateOrganizationInvitationRequest
) =>
  request<CreateOrganizationInvitationResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/invitations`,
    { method: 'POST', body: dto, token }
  );

export const revokeOrganizationInvitation = (
  token: string,
  organizationId: string,
  invitationId: string
) =>
  request<OrganizationInvitationResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/invitations/${encodeURIComponent(invitationId)}/revoke`,
    { method: 'POST', token }
  );

export const approveOrganizationInvitation = (
  token: string,
  organizationId: string,
  invitationId: string
) =>
  request<OrganizationInvitationResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/invitations/${encodeURIComponent(invitationId)}/approve`,
    { method: 'POST', token }
  );

export const acceptOrganizationInvitation = (
  token: string,
  dto: AcceptOrganizationInvitationRequest
) =>
  request<OrganizationInvitationResponse>('/organization-invitations/accept', {
    method: 'POST',
    body: dto,
    token,
  });

// ---------------------------------------------------------------------------
// Privileged organization programs (Sprint 4 Step 14).
// ---------------------------------------------------------------------------

export interface ProgramTranslationRequest {
  locale: 'fr' | 'en' | 'ar';
  title: string;
  description?: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
}

export interface CreateProgramRequest {
  title: string;
  slug?: string;
  description?: string | null;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
  teachingLanguage: string;
  defaultLocale?: 'fr' | 'en' | 'ar';
  translations?: ProgramTranslationRequest[];
  tuitionFeeAmount?: number | null;
  tuitionFeeCurrency?: string | null;
  applicationDeadline: string;
}

export type UpdateProgramRequest = Partial<CreateProgramRequest>;

export const listOrganizationPrograms = (
  token: string,
  organizationId: string,
  params: { limit?: number; offset?: number } = {}
) =>
  request<ProgramListResponse>(
    withQuery(`/organizations/${encodeURIComponent(organizationId)}/programs`, {
      limit: params.limit,
      offset: params.offset,
    }),
    { token }
  );

export const getOrganizationProgram = (
  token: string,
  organizationId: string,
  programId: string
) =>
  request<ProgramResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/programs/${encodeURIComponent(programId)}`,
    { token }
  );

export const getProgramPublicationReadiness = (
  token: string,
  organizationId: string,
  programId: string
) =>
  request<ProgramPublicationReadinessResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/programs/${encodeURIComponent(programId)}/publication-readiness`,
    { token }
  );

export const createOrganizationProgram = (
  token: string,
  organizationId: string,
  dto: CreateProgramRequest
) =>
  request<ProgramResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/programs`,
    { method: 'POST', body: dto, token }
  );

export const updateOrganizationProgram = (
  token: string,
  organizationId: string,
  programId: string,
  dto: UpdateProgramRequest
) =>
  request<ProgramResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/programs/${encodeURIComponent(programId)}`,
    { method: 'PATCH', body: dto, token }
  );

export const publishOrganizationProgram = (
  token: string,
  organizationId: string,
  programId: string
) =>
  request<ProgramResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/programs/${encodeURIComponent(programId)}/publish`,
    { method: 'POST', token }
  );

export const archiveOrganizationProgram = (
  token: string,
  organizationId: string,
  programId: string
) =>
  request<ProgramResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/programs/${encodeURIComponent(programId)}/archive`,
    { method: 'POST', token }
  );

// ---------------------------------------------------------------------------
// Sprint 5 — public catalog, search, favorites, recommendations, management
// ---------------------------------------------------------------------------

export interface ListParams {
  limit?: number;
  offset?: number;
}

export const listPublicAlternanceOffers = (params: ListParams = {}) =>
  request<PublicAlternanceOfferListResponse>(
    withQuery('/public/offers', { limit: params.limit, offset: params.offset })
  );

export const getPublicAlternanceOffer = (
  organizationSlug: string,
  offerSlug: string
) =>
  request<PublicAlternanceOfferResponse>(
    `/public/organizations/${encodeURIComponent(organizationSlug)}/offers/${encodeURIComponent(offerSlug)}`
  );

export const listPublicScholarships = (params: ListParams = {}) =>
  request<PublicScholarshipListResponse>(
    withQuery('/public/scholarships', {
      limit: params.limit,
      offset: params.offset,
    })
  );

export const getPublicScholarship = (slug: string) =>
  request<PublicScholarshipResponse>(
    `/public/scholarships/${encodeURIComponent(slug)}`
  );

export interface ProgramSearchParams {
  q?: string;
  field?: string;
  level?: string;
  degree?: string;
  language?: string;
  city?: string;
  minFee?: number;
  maxFee?: number;
  deadlineBefore?: string;
  deadlineAfter?: string;
  limit?: number;
  cursor?: string;
}
export const searchPublicPrograms = (params: ProgramSearchParams = {}) =>
  request<ProgramSearchResponse>(
    withQuery('/public/programs/search', {
      q: params.q,
      field: params.field,
      level: params.level,
      degree: params.degree,
      language: params.language,
      city: params.city,
      minFee: params.minFee,
      maxFee: params.maxFee,
      deadlineBefore: params.deadlineBefore,
      deadlineAfter: params.deadlineAfter,
      limit: params.limit,
      cursor: params.cursor,
    })
  );

// Favorites
export type FavoriteTargetType =
  'PROGRAM' | 'ORGANIZATION' | 'ALTERNANCE_OFFER' | 'SCHOLARSHIP';
export const addFavorite = (
  token: string,
  body: { targetType: FavoriteTargetType; targetId: string }
) => request<FavoriteResponse>('/favorites', { method: 'POST', token, body });
export const listFavorites = (token: string, params: ListParams = {}) =>
  request<FavoriteListResponse>(
    withQuery('/favorites', { limit: params.limit, offset: params.offset }),
    { token }
  );
export const getFavoritesDelta = (token: string, since?: string) =>
  request<FavoriteDeltaResponse>(withQuery('/favorites/delta', { since }), {
    token,
  });
export const resolveFavorites = (token: string, ids: string[]) =>
  request<ResolveFavoritesResponse>('/favorites/resolve', {
    method: 'POST',
    token,
    body: { ids },
  });
export const removeFavorite = (token: string, id: string) =>
  request<FavoriteResponse>(`/favorites/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });

// Recommendations
export const getProgramRecommendations = (token: string, limit?: number) =>
  request<RecommendationListResponse>(
    withQuery('/recommendations/programs', { limit }),
    { token }
  );

// Alternance offers — org scoped management
export interface AlternanceOfferTranslationInput {
  locale: 'fr' | 'en' | 'ar';
  title: string;
  description: string;
  location?: string | null;
}
export interface CreateAlternanceOfferRequest {
  title: string;
  slug: string;
  description: string;
  contractType: 'INTERNSHIP' | 'APPRENTICESHIP' | 'WORK_STUDY';
  startDate: string;
  endDate?: string | null;
  location?: string | null;
  skills?: string[];
  defaultLocale?: 'fr' | 'en' | 'ar';
  translations?: AlternanceOfferTranslationInput[];
}
export type UpdateAlternanceOfferRequest =
  Partial<CreateAlternanceOfferRequest>;
export const listOrganizationAlternanceOffers = (
  token: string,
  organizationId: string,
  params: ListParams = {}
) =>
  request<AlternanceOfferListResponse>(
    withQuery(
      `/organizations/${encodeURIComponent(organizationId)}/alternance-offers`,
      { limit: params.limit, offset: params.offset }
    ),
    { token }
  );
export const createOrganizationAlternanceOffer = (
  token: string,
  organizationId: string,
  dto: CreateAlternanceOfferRequest
) =>
  request<AlternanceOfferResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/alternance-offers`,
    { method: 'POST', token, body: dto }
  );
export const updateOrganizationAlternanceOffer = (
  token: string,
  organizationId: string,
  id: string,
  dto: UpdateAlternanceOfferRequest
) =>
  request<AlternanceOfferResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/alternance-offers/${encodeURIComponent(id)}`,
    { method: 'PATCH', token, body: dto }
  );
export const publishOrganizationAlternanceOffer = (
  token: string,
  organizationId: string,
  id: string
) =>
  request<AlternanceOfferResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/alternance-offers/${encodeURIComponent(id)}/publish`,
    { method: 'POST', token }
  );
export const archiveOrganizationAlternanceOffer = (
  token: string,
  organizationId: string,
  id: string
) =>
  request<AlternanceOfferResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/alternance-offers/${encodeURIComponent(id)}/archive`,
    { method: 'POST', token }
  );

// Scholarships — platform management
export interface ScholarshipTranslationInput {
  locale: 'fr' | 'en' | 'ar';
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount?: string | null;
  coverage?: string | null;
}
export interface CreateScholarshipRequest {
  title: string;
  slug: string;
  description: string;
  eligibilityCriteria: string;
  amount?: string | null;
  coverage?: string | null;
  currency?: string | null;
  openingDate?: string | null;
  closingDate?: string | null;
  isExternal: boolean;
  externalUrl?: string | null;
  organizationId?: string | null;
  defaultLocale?: 'fr' | 'en' | 'ar';
  translations?: ScholarshipTranslationInput[];
}
export type UpdateScholarshipRequest = Partial<CreateScholarshipRequest>;
export const listScholarships = (token: string, params: ListParams = {}) =>
  request<ScholarshipListResponse>(
    withQuery('/scholarships', { limit: params.limit, offset: params.offset }),
    { token }
  );
export const createScholarship = (
  token: string,
  dto: CreateScholarshipRequest
) =>
  request<ScholarshipResponse>('/scholarships', {
    method: 'POST',
    token,
    body: dto,
  });
export const updateScholarship = (
  token: string,
  id: string,
  dto: UpdateScholarshipRequest
) =>
  request<ScholarshipResponse>(`/scholarships/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body: dto,
  });
export const publishScholarship = (token: string, id: string) =>
  request<ScholarshipResponse>(
    `/scholarships/${encodeURIComponent(id)}/publish`,
    { method: 'POST', token }
  );
export const archiveScholarship = (token: string, id: string) =>
  request<ScholarshipResponse>(
    `/scholarships/${encodeURIComponent(id)}/archive`,
    { method: 'POST', token }
  );

// Scholarships — org scoped management
export const listOrganizationScholarships = (
  token: string,
  organizationId: string,
  params: ListParams = {}
) =>
  request<ScholarshipListResponse>(
    withQuery(
      `/organizations/${encodeURIComponent(organizationId)}/scholarships`,
      { limit: params.limit, offset: params.offset }
    ),
    { token }
  );
export const createOrganizationScholarship = (
  token: string,
  organizationId: string,
  dto: CreateScholarshipRequest
) =>
  request<ScholarshipResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/scholarships`,
    { method: 'POST', token, body: dto }
  );
export const updateOrganizationScholarship = (
  token: string,
  organizationId: string,
  id: string,
  dto: UpdateScholarshipRequest
) =>
  request<ScholarshipResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/scholarships/${encodeURIComponent(id)}`,
    { method: 'PATCH', token, body: dto }
  );
export const publishOrganizationScholarship = (
  token: string,
  organizationId: string,
  id: string
) =>
  request<ScholarshipResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/scholarships/${encodeURIComponent(id)}/publish`,
    { method: 'POST', token }
  );
export const archiveOrganizationScholarship = (
  token: string,
  organizationId: string,
  id: string
) =>
  request<ScholarshipResponse>(
    `/organizations/${encodeURIComponent(organizationId)}/scholarships/${encodeURIComponent(id)}/archive`,
    { method: 'POST', token }
  );
