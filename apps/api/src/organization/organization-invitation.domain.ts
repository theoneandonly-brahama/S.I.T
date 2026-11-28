export const ORGANIZATION_INVITATION_ROLES = [
  'ORGANIZATION_ADMIN',
  'ORGANIZATION_MEMBER',
] as const;
export type OrganizationInvitationRole =
  (typeof ORGANIZATION_INVITATION_ROLES)[number];

export const ORGANIZATION_INVITATION_STATUSES = [
  'PENDING',
  'ACCEPTED_PENDING_APPROVAL',
  'APPROVED',
  'REVOKED',
] as const;
export type OrganizationInvitationStatus =
  (typeof ORGANIZATION_INVITATION_STATUSES)[number];

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class OrganizationInvitationDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrganizationInvitationDomainError';
  }
}

export function normalizeInvitationEmail(email: string | undefined): string {
  const normalized = email?.trim().toLowerCase() ?? '';
  if (!normalized)
    throw new OrganizationInvitationDomainError('email is required.');
  if (normalized.length > 320)
    throw new OrganizationInvitationDomainError('email is too long.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))
    throw new OrganizationInvitationDomainError('email is invalid.');
  return normalized;
}

export function normalizeInvitationRole(
  role: string | undefined
): OrganizationInvitationRole {
  if (
    !role ||
    !ORGANIZATION_INVITATION_ROLES.includes(role as OrganizationInvitationRole)
  ) {
    throw new OrganizationInvitationDomainError('role is invalid.');
  }
  return role as OrganizationInvitationRole;
}

export function isInvitationExpired(
  expiresAt: Date,
  now = new Date()
): boolean {
  return expiresAt.getTime() <= now.getTime();
}
