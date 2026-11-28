import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import {
  AcceptOrganizationInvitationDto,
  OrganizationInvitationResponseDto,
} from './dto/organization-invitation.dto.js';
import { OrganizationInvitationService } from './organization-invitation.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organization-invitations')
@UseGuards(JwtAuthGuard)
export class OrganizationInvitationAcceptController {
  constructor(private readonly invitations: OrganizationInvitationService) {}

  @Post('accept')
  async accept(
    @CurrentUser() user: RequestUser,
    @Body() dto: AcceptOrganizationInvitationDto
  ): Promise<OrganizationInvitationResponseDto> {
    const result = await this.invitations.accept(dto.token, user.sub);
    return {
      id: result.invitation.id,
      organizationId: result.invitation.organizationId,
      email: result.invitation.email,
      role: result.invitation.role,
      status: result.invitation.status,
      expiresAt: result.invitation.expiresAt,
      createdByAccountId: result.invitation.createdByAccountId,
      acceptedByAccountId: result.invitation.acceptedByAccountId,
      approvedByAccountId: result.invitation.approvedByAccountId,
      revokedAt: result.invitation.revokedAt,
      acceptedAt: result.invitation.acceptedAt,
      approvedAt: result.invitation.approvedAt,
      createdAt: result.invitation.createdAt,
      updatedAt: result.invitation.updatedAt,
    };
  }
}
