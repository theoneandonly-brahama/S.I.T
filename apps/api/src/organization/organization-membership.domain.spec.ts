import { describe, expect, it } from 'vitest';
import {
  normalizeOrganizationMembershipAssign,
  normalizeOrganizationMembershipPatch,
  OrganizationMembershipDomainError,
} from './organization-membership.domain.js';

describe('organization-membership domain', () => {
  it('normalizes assignment input', () => {
    expect(
      normalizeOrganizationMembershipAssign({
        accountId: ' 11111111-1111-4111-8111-111111111111 ',
        role: 'ORGANIZATION_ADMIN',
      })
    ).toEqual({
      accountId: '11111111-1111-4111-8111-111111111111',
      role: 'ORGANIZATION_ADMIN',
      status: 'ACTIVE',
    });
  });

  it('rejects invalid assignment input', () => {
    expect(() =>
      normalizeOrganizationMembershipAssign({
        accountId: ' ',
        role: 'ORGANIZATION_ADMIN',
      })
    ).toThrow(OrganizationMembershipDomainError);
    expect(() =>
      normalizeOrganizationMembershipAssign({
        accountId: 'x',
        role: 'BAD' as never,
      })
    ).toThrow('role is invalid.');
  });

  it('normalizes patch input and rejects invalid status/empty patch', () => {
    expect(
      normalizeOrganizationMembershipPatch({ role: 'ORGANIZATION_MEMBER' })
    ).toEqual({ role: 'ORGANIZATION_MEMBER' });
    expect(normalizeOrganizationMembershipPatch({ status: 'REVOKED' })).toEqual(
      {
        status: 'REVOKED',
      }
    );
    expect(() => normalizeOrganizationMembershipPatch({})).toThrow(
      'At least one membership field must be provided.'
    );
    expect(() =>
      normalizeOrganizationMembershipPatch({
        status: 'PENDING_PLATFORM_VALIDATION',
      })
    ).toThrow('status must be ACTIVE or REVOKED for this operation.');
  });
});
