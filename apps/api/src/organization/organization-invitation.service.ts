import { randomBytes, createHash } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type OrganizationInvitation } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { MailCarrierService } from '../mail/mail-carrier.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  INVITATION_TTL_MS,
  isInvitationExpired,
  normalizeInvitationEmail,
  normalizeInvitationRole,
  OrganizationInvitationDomainError,
} from './organization-invitation.domain.js';

@Injectable()
export class OrganizationInvitationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mail: MailCarrierService
  ) {}

  async create(
    organizationId: string,
    createdByAccountId: string,
    input: { email: string; role: string }
  ) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true },
    });
    if (!org) throw new NotFoundException('Organization not found.');

    let email: string;
    let role: 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER';
    try {
      email = normalizeInvitationEmail(input.email);
      role = normalizeInvitationRole(input.role);
    } catch (e) {
      if (e instanceof OrganizationInvitationDomainError)
        throw new BadRequestException(e.message);
      throw e;
    }

    const existingPending = await this.prisma.organizationInvitation.findFirst({
      where: {
        organizationId,
        email,
        status: 'PENDING',
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (existingPending)
      throw new ConflictException(
        'A pending invitation already exists for this email.'
      );

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const invitation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organizationInvitation.create({
        data: {
          organizationId,
          email,
          role,
          tokenHash,
          expiresAt,
          status: 'PENDING',
          createdByAccountId,
        },
      });
      const actorRef = await this.audit.actorRefFor(tx, createdByAccountId);
      await this.audit.recordOrganizationMembership(tx, {
        organizationId,
        invitationId: created.id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'invite_create',
        fromStatus: null,
        toStatus: 'PENDING',
      });
      return created;
    });

    await this.mail.send({
      to: email,
      subject: `Invitation to join ${org.name} on Study In Tunisia`,
      text: `You have been invited to join ${org.name} as ${role}. Invitation token: ${token}. This invitation expires at ${expiresAt.toISOString()}.`,
    });

    return { invitation, token };
  }

  async list(organizationId: string): Promise<OrganizationInvitation[]> {
    await this.requireOrg(organizationId);
    return this.prisma.organizationInvitation.findMany({
      where: { organizationId },
      orderBy: [{ createdAt: 'desc' }],
    });
  }

  async revoke(
    organizationId: string,
    invitationId: string,
    actorAccountId: string
  ) {
    const inv = await this.requireInvitation(organizationId, invitationId);
    if (
      inv.status !== 'PENDING' &&
      inv.status !== 'ACCEPTED_PENDING_APPROVAL'
    ) {
      throw new BadRequestException('Only pending invitations can be revoked.');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.organizationInvitation.update({
        where: { id: invitationId },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordOrganizationMembership(tx, {
        organizationId,
        invitationId,
        membershipId: await this.findMembershipIdForInvite(
          tx,
          organizationId,
          inv.email
        ),
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'invite_revoke',
        fromStatus: inv.status,
        toStatus: 'REVOKED',
      });
      if (inv.status === 'ACCEPTED_PENDING_APPROVAL') {
        await tx.organizationMembership.updateMany({
          where: {
            organizationId,
            account: { email: inv.email },
            status: 'PENDING_PLATFORM_VALIDATION',
          },
          data: { status: 'REVOKED' },
        });
      }
      return updated;
    });
  }

  async accept(token: string, actorAccountId: string) {
    const tokenHash = createHash('sha256')
      .update(token ?? '')
      .digest('hex');
    const inv = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash },
    });
    if (!inv) throw new NotFoundException('Invitation not found.');
    if (inv.status === 'REVOKED')
      throw new BadRequestException('Invitation has been revoked.');
    if (inv.status === 'APPROVED' || inv.status === 'ACCEPTED_PENDING_APPROVAL')
      throw new ConflictException('Invitation already accepted.');
    if (isInvitationExpired(inv.expiresAt))
      throw new BadRequestException('Invitation has expired.');

    const account = await this.prisma.account.findUnique({
      where: { id: actorAccountId },
      select: { id: true, email: true, isBanned: true },
    });
    if (!account) throw new UnauthorizedException('Invalid credentials.');
    if (account.isBanned) throw new ForbiddenException('Account is banned.');
    if (account.email.toLowerCase() !== inv.email.toLowerCase()) {
      throw new ForbiddenException(
        'Invitation email does not match the authenticated account.'
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.organizationInvitation.findUnique({
        where: { id: inv.id },
      });
      if (!current || current.status !== 'PENDING')
        throw new ConflictException('Invitation is no longer pending.');
      if (isInvitationExpired(current.expiresAt))
        throw new BadRequestException('Invitation has expired.');

      const existingMembership = await tx.organizationMembership.findUnique({
        where: {
          organizationId_accountId: {
            organizationId: inv.organizationId,
            accountId: actorAccountId,
          },
        },
      });
      if (existingMembership?.status === 'ACTIVE')
        throw new ConflictException('Account is already an active member.');

      const membership = existingMembership
        ? await tx.organizationMembership.update({
            where: { id: existingMembership.id },
            data: { role: inv.role, status: 'PENDING_PLATFORM_VALIDATION' },
          })
        : await tx.organizationMembership.create({
            data: {
              organizationId: inv.organizationId,
              accountId: actorAccountId,
              role: inv.role,
              status: 'PENDING_PLATFORM_VALIDATION',
              createdByAccountId: inv.createdByAccountId,
            },
          });

      const updated = await tx.organizationInvitation.update({
        where: { id: inv.id },
        data: {
          status: 'ACCEPTED_PENDING_APPROVAL',
          acceptedAt: new Date(),
          acceptedByAccountId: actorAccountId,
        },
      });

      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordOrganizationMembership(tx, {
        organizationId: inv.organizationId,
        invitationId: inv.id,
        membershipId: membership.id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'invite_accept',
        fromStatus: 'PENDING',
        toStatus: 'ACCEPTED_PENDING_APPROVAL',
      });

      return { invitation: updated, membership };
    });
  }

  async approve(
    organizationId: string,
    invitationId: string,
    actorAccountId: string
  ) {
    const inv = await this.requireInvitation(organizationId, invitationId);
    if (inv.status !== 'ACCEPTED_PENDING_APPROVAL') {
      throw new BadRequestException(
        'Invitation must be accepted and pending platform approval.'
      );
    }
    if (!inv.acceptedByAccountId)
      throw new BadRequestException('Invitation has no accepted account.');

    return this.prisma.$transaction(async (tx) => {
      const updatedInvitation = await tx.organizationInvitation.update({
        where: { id: invitationId },
        data: {
          status: 'APPROVED',
          approvedAt: new Date(),
          approvedByAccountId: actorAccountId,
        },
      });

      const membership = await tx.organizationMembership.findUnique({
        where: {
          organizationId_accountId: {
            organizationId,
            accountId: inv.acceptedByAccountId!,
          },
        },
      });
      if (!membership)
        throw new NotFoundException('Pending membership not found.');
      const updatedMembership = await tx.organizationMembership.update({
        where: { id: membership.id },
        data: { status: 'ACTIVE', role: inv.role },
      });

      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordOrganizationMembership(tx, {
        organizationId,
        invitationId,
        membershipId: membership.id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'membership_approve',
        fromStatus: 'PENDING_PLATFORM_VALIDATION',
        toStatus: 'ACTIVE',
      });

      return { invitation: updatedInvitation, membership: updatedMembership };
    });
  }

  private async requireOrg(organizationId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Organization not found.');
  }

  private async requireInvitation(
    organizationId: string,
    invitationId: string
  ) {
    const inv = await this.prisma.organizationInvitation.findFirst({
      where: { id: invitationId, organizationId },
    });
    if (!inv) throw new NotFoundException('Invitation not found.');
    return inv;
  }

  private async findMembershipIdForInvite(
    tx: Prisma.TransactionClient,
    organizationId: string,
    email: string
  ) {
    const account = await tx.account.findUnique({
      where: { email },
      select: { id: true },
    });
    if (!account) return null;
    const m = await tx.organizationMembership.findUnique({
      where: {
        organizationId_accountId: { organizationId, accountId: account.id },
      },
      select: { id: true },
    });
    return m?.id ?? null;
  }
}
