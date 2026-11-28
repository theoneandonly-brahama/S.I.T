import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role, type OrganizationInvitation } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { OrganizationAuthorizationService } from './organization-authorization.service.js';
import {
  CreateOrganizationInvitationDto,
  CreateOrganizationInvitationResponseDto,
  OrganizationInvitationResponseDto,
} from './dto/organization-invitation.dto.js';
import { OrganizationInvitationService } from './organization-invitation.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organizations/:organizationId/invitations')
@UseGuards(JwtAuthGuard)
export class OrganizationInvitationController {
  constructor(
    private readonly invitations: OrganizationInvitationService,
    private readonly orgAuth: OrganizationAuthorizationService
  ) {}

  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: CreateOrganizationInvitationDto
  ): Promise<CreateOrganizationInvitationResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    const { invitation, token } = await this.invitations.create(
      organizationId,
      user.sub,
      dto
    );
    return { invitation: this.toResponse(invitation), token };
  }

  @Get()
  async list(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string
  ): Promise<OrganizationInvitationResponseDto[]> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    const rows = await this.invitations.list(organizationId);
    return rows.map((r) => this.toResponse(r));
  }

  @Post(':invitationId/revoke')
  async revoke(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('invitationId', ParseUUIDPipe) invitationId: string
  ): Promise<OrganizationInvitationResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    return this.toResponse(
      await this.invitations.revoke(organizationId, invitationId, user.sub)
    );
  }

  @Post(':invitationId/approve')
  async approve(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('invitationId', ParseUUIDPipe) invitationId: string
  ): Promise<OrganizationInvitationResponseDto> {
    if (!this.orgAuth.isPlatformOverride(user.role)) {
      throw new ForbiddenException(
        'Only platform administrators can approve invitations.'
      );
    }
    const result = await this.invitations.approve(
      organizationId,
      invitationId,
      user.sub
    );
    return this.toResponse(result.invitation);
  }

  private toResponse(
    inv: OrganizationInvitation
  ): OrganizationInvitationResponseDto {
    return {
      id: inv.id,
      organizationId: inv.organizationId,
      email: inv.email,
      role: inv.role,
      status: inv.status,
      expiresAt: inv.expiresAt,
      createdByAccountId: inv.createdByAccountId,
      acceptedByAccountId: inv.acceptedByAccountId,
      approvedByAccountId: inv.approvedByAccountId,
      revokedAt: inv.revokedAt,
      acceptedAt: inv.acceptedAt,
      approvedAt: inv.approvedAt,
      createdAt: inv.createdAt,
      updatedAt: inv.updatedAt,
    };
  }
}
