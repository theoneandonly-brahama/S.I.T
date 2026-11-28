import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

/**
 * VerifyTokenDto is the query string for GET /confirmation-token/verify.
 *
 * Validation rules:
 * - token: required, non-empty string
 */
export class VerifyTokenDto {
  @ApiProperty({
    description: 'The confirmation token from the link.',
    example: 'opaque-confirmation-token',
  })
  @IsString()
  token: string;
}
