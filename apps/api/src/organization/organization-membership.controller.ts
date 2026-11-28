import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role, type OrganizationMembership } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { OrganizationAuthorizationService } from './organization-authorization.service.js';
import {
  AssignOrganizationMembershipDto,
  EligibleOrganizationMemberAccountDto,
  OrganizationMembershipResponseDto,
  UpdateOrganizationMembershipDto,
} from './dto/organization-membership.dto.js';
import { OrganizationMembershipService } from './organization-membership.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organizations/:organizationId/memberships')
@UseGuards(JwtAuthGuard)
export class OrganizationMembershipController {
  constructor(
    private readonly memberships: OrganizationMembershipService,
    private readonly orgAuth: OrganizationAuthorizationService
  ) {}

  @Post()
  async assign(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() dto: AssignOrganizationMembershipDto
  ): Promise<OrganizationMembershipResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    return this.toResponse(
      await this.memberships.assign(organizationId, user.sub, dto)
    );
  }

  @Get()
  async list(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string
  ): Promise<OrganizationMembershipResponseDto[]> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    const memberships =
      await this.memberships.listByOrganization(organizationId);
    return memberships.map((membership) => this.toResponse(membership));
  }

  @Get('eligible-accounts')
  async listEligibleAccounts(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string
  ): Promise<EligibleOrganizationMemberAccountDto[]> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    return this.memberships.listEligibleAccounts(organizationId);
  }

  @Patch(':membershipId')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('membershipId', new ParseUUIDPipe()) membershipId: string,
    @Body() dto: UpdateOrganizationMembershipDto
  ): Promise<OrganizationMembershipResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_MEMBERSHIPS');
    return this.toResponse(
      await this.memberships.update(organizationId, membershipId, user.sub, dto)
    );
  }

  private toResponse(
    membership: OrganizationMembership
  ): OrganizationMembershipResponseDto {
    return {
      id: membership.id,
      organizationId: membership.organizationId,
      accountId: membership.accountId,
      role: membership.role,
      status: membership.status,
      createdByAccountId: membership.createdByAccountId,
      createdAt: membership.createdAt,
      updatedAt: membership.updatedAt,
    };
  }
}
