import { ApiProperty } from '@nestjs/swagger';

/** GET /verification/notifications/me item. */
export class VerificationNotificationDto {
  @ApiProperty({ example: 'uuid' })
  id: string;

  @ApiProperty({
    description: 'Owning verification request id.',
    example: 'uuid',
  })
  requestId: string;

  @ApiProperty({
    description: 'Stable request correlation identifier.',
    example: 'uuid',
  })
  correlationId: string;

  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  type: 'APPROVED' | 'REJECTED';

  @ApiProperty({ example: 'Verification update' })
  title: string;

  @ApiProperty({ example: 'Document quality: identity document is blurred.' })
  body: string;

  @ApiProperty({
    nullable: true,
    example: '2026-11-25T15:00:00.000Z',
  })
  readAt: Date | null;

  @ApiProperty({ example: '2026-11-25T15:00:00.000Z' })
  createdAt: Date;
}

export class UnreadCountDto {
  @ApiProperty({ example: 3 })
  count: number;
}
