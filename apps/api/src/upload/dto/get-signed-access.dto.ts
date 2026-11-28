import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

/**
 * GetSignedAccessDto is reserved for future query parameters on
 * GET /upload/:key/signed-access (e.g. download format, expiry override).
 */
export class GetSignedAccessDto {
  @ApiPropertyOptional({
    description: 'Reserved for future download format selection.',
    example: 'inline',
  })
  @IsOptional()
  @IsString()
  format?: string;
}
