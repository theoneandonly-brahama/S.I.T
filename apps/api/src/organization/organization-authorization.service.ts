import { ForbiddenException, Injectable } from '@nestjs/common';
import { Role, type OrganizationMembershipRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

export type OrgCapability =
  'MANAGE_ORG' | 'MANAGE_MEMBERSHIPS' | 'MANAGE_PROGRAMS';

const CAPABILITY_ROLES: Record<
  OrgCapability,
  readonly OrganizationMembershipRole[]
> = {
  MANAGE_ORG: ['ORGANIZATION_ADMIN'],
  MANAGE_MEMBERSHIPS: ['ORGANIZATION_ADMIN'],
  MANAGE_PROGRAMS: ['ORGANIZATION_ADMIN', 'ORGANIZATION_MEMBER'],
};

@Injectable()
export class OrganizationAuthorizationService {
  constructor(private readonly prisma: PrismaService) {}

  isPlatformOverride(role: Role | undefined): boolean {
    return role === 'SUPER_ADMINISTRATOR' || role === 'PLATFORM_STAFF';
  }

  async assertCan(
    organizationId: string,
    user: { sub: string; role: Role },
    capability: OrgCapability
  ): Promise<void> {
    if (this.isPlatformOverride(user.role)) return;

    const allowedRoles = CAPABILITY_ROLES[capability];
    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        organizationId,
        accountId: user.sub,
        status: 'ACTIVE',
        role: { in: [...allowedRoles] },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenException('Insufficient organization permissions.');
    }
  }
}
