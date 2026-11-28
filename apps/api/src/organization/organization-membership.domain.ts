export const ORGANIZATION_MEMBERSHIP_ROLES = [
  'ORGANIZATION_ADMIN',
  'ORGANIZATION_MEMBER',
] as const;

export type OrganizationMembershipRole =
  (typeof ORGANIZATION_MEMBERSHIP_ROLES)[number];

export const ORGANIZATION_MEMBERSHIP_STATUSES = [
  'ACTIVE',
  'REVOKED',
  'PENDING_PLATFORM_VALIDATION',
] as const;

export type OrganizationMembershipStatus =
  (typeof ORGANIZATION_MEMBERSHIP_STATUSES)[number];

export const ASSIGNABLE_ORGANIZATION_MEMBERSHIP_STATUSES = [
  'ACTIVE',
] as const satisfies readonly OrganizationMembershipStatus[];

export const MUTABLE_ORGANIZATION_MEMBERSHIP_STATUSES = [
  'ACTIVE',
  'REVOKED',
] as const satisfies readonly OrganizationMembershipStatus[];

export class OrganizationMembershipDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrganizationMembershipDomainError';
  }
}

export interface OrganizationMembershipAssignInput {
  accountId: string;
  role: OrganizationMembershipRole;
}

export interface NormalizedOrganizationMembershipAssign {
  accountId: string;
  role: OrganizationMembershipRole;
  status: 'ACTIVE';
}

export interface OrganizationMembershipPatchInput {
  role?: OrganizationMembershipRole;
  status?: OrganizationMembershipStatus;
}

export interface NormalizedOrganizationMembershipPatch {
  role?: OrganizationMembershipRole;
  status?: 'ACTIVE' | 'REVOKED';
}

export function normalizeOrganizationMembershipAssign(
  input: OrganizationMembershipAssignInput
): NormalizedOrganizationMembershipAssign {
  const accountId = input.accountId?.trim();
  if (!accountId) {
    throw new OrganizationMembershipDomainError('accountId is required.');
  }
  if (!ORGANIZATION_MEMBERSHIP_ROLES.includes(input.role)) {
    throw new OrganizationMembershipDomainError('role is invalid.');
  }
  return { accountId, role: input.role, status: 'ACTIVE' };
}

export function normalizeOrganizationMembershipPatch(
  input: OrganizationMembershipPatchInput
): NormalizedOrganizationMembershipPatch {
  const patch: NormalizedOrganizationMembershipPatch = {};

  if (input.role !== undefined) {
    if (!ORGANIZATION_MEMBERSHIP_ROLES.includes(input.role)) {
      throw new OrganizationMembershipDomainError('role is invalid.');
    }
    patch.role = input.role;
  }

  if (input.status !== undefined) {
    if (
      !MUTABLE_ORGANIZATION_MEMBERSHIP_STATUSES.includes(
        input.status as 'ACTIVE' | 'REVOKED'
      )
    ) {
      throw new OrganizationMembershipDomainError(
        'status must be ACTIVE or REVOKED for this operation.'
      );
    }
    patch.status = input.status as 'ACTIVE' | 'REVOKED';
  }

  if (Object.keys(patch).length === 0) {
    throw new OrganizationMembershipDomainError(
      'At least one membership field must be provided.'
    );
  }

  return patch;
}
