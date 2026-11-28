import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import {
  ORGANIZATION_MEMBERSHIP_ROLES,
  ORGANIZATION_MEMBERSHIP_STATUSES,
  type OrganizationMembershipRole,
  type OrganizationMembershipStatus,
} from '../organization-membership.domain.js';

const MUTABLE_STATUSES = ['ACTIVE', 'REVOKED'] as const;

export class AssignOrganizationMembershipDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Account to assign as organization member.',
  })
  @IsUUID()
  accountId: string;

  @ApiProperty({ enum: ORGANIZATION_MEMBERSHIP_ROLES })
  @IsIn(ORGANIZATION_MEMBERSHIP_ROLES)
  role: OrganizationMembershipRole;
}

export class UpdateOrganizationMembershipDto {
  @ApiPropertyOptional({ enum: ORGANIZATION_MEMBERSHIP_ROLES })
  @IsOptional()
  @IsIn(ORGANIZATION_MEMBERSHIP_ROLES)
  role?: OrganizationMembershipRole;

  @ApiPropertyOptional({ enum: MUTABLE_STATUSES })
  @IsOptional()
  @IsIn(MUTABLE_STATUSES)
  status?: OrganizationMembershipStatus;
}

export class OrganizationMembershipResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  organizationId: string;

  @ApiProperty({ format: 'uuid' })
  accountId: string;

  @ApiProperty({ enum: ORGANIZATION_MEMBERSHIP_ROLES })
  role: OrganizationMembershipRole;

  @ApiProperty({ enum: ORGANIZATION_MEMBERSHIP_STATUSES })
  status: OrganizationMembershipStatus;

  @ApiProperty({ format: 'uuid' })
  createdByAccountId: string;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class EligibleOrganizationMemberAccountDto {
  @ApiProperty({ format: 'uuid' })
  accountId: string;

  @ApiProperty()
  email: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  firstName: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  lastName: string | null;
}
