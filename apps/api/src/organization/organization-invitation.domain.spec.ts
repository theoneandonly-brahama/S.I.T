import { describe, expect, it } from 'vitest';
import {
  isInvitationExpired,
  normalizeInvitationEmail,
  normalizeInvitationRole,
  OrganizationInvitationDomainError,
} from './organization-invitation.domain.js';

describe('organization invitation domain', () => {
  it('normalizes email and role', () => {
    expect(normalizeInvitationEmail('  A@B.COM ')).toBe('a@b.com');
    expect(normalizeInvitationRole('ORGANIZATION_ADMIN')).toBe(
      'ORGANIZATION_ADMIN'
    );
  });

  it('rejects invalid email/role', () => {
    expect(() => normalizeInvitationEmail('bad')).toThrow(
      OrganizationInvitationDomainError
    );
    expect(() => normalizeInvitationRole('OWNER' as never)).toThrow(
      OrganizationInvitationDomainError
    );
  });

  it('detects expiry', () => {
    expect(isInvitationExpired(new Date(Date.now() - 1000))).toBe(true);
    expect(isInvitationExpired(new Date(Date.now() + 60_000))).toBe(false);
  });
});
