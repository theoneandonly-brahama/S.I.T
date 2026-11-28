import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

/**
 * RefreshDto is the request body for POST /auth/refresh and POST /auth/logout.
 *
 * Validation rules:
 * - refreshToken: required, non-empty string
 */
export class RefreshDto {
  @ApiProperty({
    description: 'The refresh token returned at login.',
    example: 'opaque-refresh-token',
  })
  @IsString()
  refreshToken: string;
}
