import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role, type OrganizationMembership } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  normalizeOrganizationMembershipAssign,
  normalizeOrganizationMembershipPatch,
  OrganizationMembershipDomainError,
  type OrganizationMembershipAssignInput,
  type OrganizationMembershipPatchInput,
} from './organization-membership.domain.js';

@Injectable()
export class OrganizationMembershipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async assign(
    organizationId: string,
    createdByAccountId: string,
    input: OrganizationMembershipAssignInput
  ): Promise<OrganizationMembership> {
    let normalized;
    try {
      normalized = normalizeOrganizationMembershipAssign(input);
    } catch (error) {
      if (error instanceof OrganizationMembershipDomainError)
        throw new BadRequestException(error.message);
      throw error;
    }

    await this.requireOrganization(organizationId);
    const account = await this.prisma.account.findUnique({
      where: { id: normalized.accountId },
      select: { id: true, isBanned: true },
    });
    if (!account) throw new NotFoundException('Account not found.');
    if (account.isBanned)
      throw new BadRequestException(
        'Cannot assign membership to a banned account.'
      );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const membership = await tx.organizationMembership.create({
          data: {
            organizationId,
            accountId: normalized.accountId,
            role: normalized.role,
            status: normalized.status,
            createdByAccountId,
          },
        });
        const actorRef = await this.audit.actorRefFor(tx, createdByAccountId);
        await this.audit.recordOrganizationMembership(tx, {
          organizationId,
          membershipId: membership.id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'membership_approve',
          fromStatus: null,
          toStatus: membership.status,
        });
        return membership;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Account is already a member of this organization.'
        );
      }
      throw error;
    }
  }

  async listByOrganization(
    organizationId: string
  ): Promise<OrganizationMembership[]> {
    await this.requireOrganization(organizationId);
    return this.prisma.organizationMembership.findMany({
      where: { organizationId },
      orderBy: [{ createdAt: 'asc' }],
    });
  }

  async update(
    organizationId: string,
    membershipId: string,
    actorAccountId: string,
    input: OrganizationMembershipPatchInput
  ): Promise<OrganizationMembership> {
    const before = await this.requireMembership(organizationId, membershipId);

    let patch;
    try {
      patch = normalizeOrganizationMembershipPatch(input);
    } catch (error) {
      if (error instanceof OrganizationMembershipDomainError)
        throw new BadRequestException(error.message);
      throw error;
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.organizationMembership.update({
        where: { id: membershipId },
        data: patch,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      const transition =
        patch.status === 'REVOKED'
          ? 'membership_revoke'
          : 'membership_role_change';
      await this.audit.recordOrganizationMembership(tx, {
        organizationId,
        membershipId,
        actorRef,
        actorKind: 'REVIEWER',
        transition,
        fromStatus: before.status,
        toStatus: updated.status,
      });
      return updated;
    });
  }

  async listEligibleAccounts(organizationId: string): Promise<
    Array<{
      accountId: string;
      email: string;
      firstName: string | null;
      lastName: string | null;
    }>
  > {
    await this.requireOrganization(organizationId);
    const accounts = await this.prisma.account.findMany({
      where: {
        role: Role.UNIVERSITY_EMPLOYEE,
        organizationMemberships: { none: { organizationId, status: 'ACTIVE' } },
      },
      select: {
        id: true,
        email: true,
        profile: { select: { firstName: true, lastName: true } },
      },
      orderBy: [{ email: 'asc' }],
      take: 200,
    });
    return accounts.map((a) => ({
      accountId: a.id,
      email: a.email,
      firstName: a.profile?.firstName ?? null,
      lastName: a.profile?.lastName ?? null,
    }));
  }

  private async requireOrganization(organizationId: string): Promise<void> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found.');
  }

  private async requireMembership(
    organizationId: string,
    membershipId: string
  ): Promise<OrganizationMembership> {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { id: membershipId, organizationId },
    });
    if (!membership)
      throw new NotFoundException('Organization membership not found.');
    return membership;
  }
}
