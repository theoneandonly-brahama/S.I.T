import { Role } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * AccountResponseDto is the safe representation of an Account returned
 * to callers. It deliberately excludes passwordHash so credentials
 * never leak through service responses.
 */
export class AccountResponseDto {
  @ApiProperty({ description: 'Account identifier.', example: 'uuid' })
  id: string;
  @ApiProperty({
    description: 'Account email.',
    example: 'student@university.tn',
  })
  email: string;
  @ApiProperty({
    description: 'Account role.',
    example: 'STUDENT',
    enum: [
      'STUDENT',
      'UNIVERSITY_EMPLOYEE',
      'ADVISER',
      'SUB_ADMINISTRATOR',
      'PLATFORM_STAFF',
    ],
  })
  role: Role;
  @ApiProperty({
    description: 'Whether the address is confirmed.',
    example: true,
  })
  isVerified: boolean;
  @ApiProperty({
    description: 'Whether the account is banned.',
    example: false,
  })
  isBanned: boolean;
  @ApiPropertyOptional({
    description: 'Ban timestamp.',
    example: '2026-11-01T12:00:00.000Z',
  })
  bannedAt?: Date;
  @ApiPropertyOptional({
    description: 'Ban expiry timestamp.',
    example: '2026-11-08T12:00:00.000Z',
  })
  bannedUntil?: Date;
  @ApiPropertyOptional({
    description: 'Ban reason.',
    example: 'policy violation',
  })
  banReason?: string;
  @ApiProperty({
    description: 'Creation timestamp.',
    example: '2026-11-01T12:00:00.000Z',
  })
  createdAt: Date;
  @ApiProperty({
    description: 'Last update timestamp.',
    example: '2026-11-01T12:00:00.000Z',
  })
  updatedAt: Date;
}
