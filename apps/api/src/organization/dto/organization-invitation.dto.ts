import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString } from 'class-validator';
import {
  ORGANIZATION_INVITATION_ROLES,
  type OrganizationInvitationRole,
} from '../organization-invitation.domain.js';

export class CreateOrganizationInvitationDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty({ enum: ORGANIZATION_INVITATION_ROLES })
  @IsIn(ORGANIZATION_INVITATION_ROLES)
  role: OrganizationInvitationRole;
}

export class AcceptOrganizationInvitationDto {
  @ApiProperty() @IsString() token: string;
}

export class OrganizationInvitationResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() organizationId: string;
  @ApiProperty() email: string;
  @ApiProperty({ enum: ORGANIZATION_INVITATION_ROLES })
  role: OrganizationInvitationRole;
  @ApiProperty() status: string;
  @ApiProperty({ format: 'date-time' }) expiresAt: Date;
  @ApiProperty() createdByAccountId: string;
  @ApiPropertyOptional({ type: String, nullable: true }) acceptedByAccountId:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) approvedByAccountId:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  revokedAt: Date | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  acceptedAt: Date | null;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  approvedAt: Date | null;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
}

export class CreateOrganizationInvitationResponseDto {
  @ApiProperty({ type: OrganizationInvitationResponseDto })
  invitation: OrganizationInvitationResponseDto;
  @ApiProperty() token: string;
}
