import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { OrganizationAuthorizationService } from './organization-authorization.service.js';

const prisma = {
  organizationMembership: { findFirst: vi.fn() },
};

describe('OrganizationAuthorizationService', () => {
  let service: OrganizationAuthorizationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new OrganizationAuthorizationService(prisma as never);
  });

  it('allows platform override', async () => {
    await expect(
      service.assertCan(
        'org-1',
        { sub: 'u1', role: Role.SUPER_ADMINISTRATOR },
        'MANAGE_ORG'
      )
    ).resolves.toBeUndefined();
    expect(prisma.organizationMembership.findFirst).not.toHaveBeenCalled();
  });

  it('allows active member with required role and denies otherwise', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({ id: 'm1' });
    await expect(
      service.assertCan(
        'org-1',
        { sub: 'u1', role: Role.STUDENT },
        'MANAGE_PROGRAMS'
      )
    ).resolves.toBeUndefined();

    prisma.organizationMembership.findFirst.mockResolvedValue(null);
    await expect(
      service.assertCan(
        'org-1',
        { sub: 'u1', role: Role.STUDENT },
        'MANAGE_ORG'
      )
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
