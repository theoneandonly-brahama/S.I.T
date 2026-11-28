import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * SessionResponseDto is the safe representation of a Session returned
 * to callers. It excludes internal Prisma metadata and only exposes
 * fields needed by the session lifecycle.
 */
export class SessionResponseDto {
  @ApiProperty({ description: 'Session identifier.', example: 'uuid' })
  id: string;

  @ApiProperty({ description: 'Owning account id.', example: 'uuid' })
  accountId: string;

  @ApiProperty({
    description: 'Refresh expiry timestamp.',
    example: '2026-11-08T12:00:00.000Z',
  })
  expiresAt: Date;

  @ApiPropertyOptional({
    description: 'Revocation timestamp.',
    example: '2026-11-02T12:00:00.000Z',
  })
  revokedAt?: Date;

  @ApiProperty({
    description: 'Issuance timestamp.',
    example: '2026-11-01T12:00:00.000Z',
  })
  createdAt: Date;
}
