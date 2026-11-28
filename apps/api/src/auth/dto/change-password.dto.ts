import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';

/**
 * ChangePasswordDto is the request body for POST /auth/change-password.
 *
 * Validation rules:
 * - currentPassword: required, 8-128 characters
 * - newPassword: required, 8-128 characters (policy re-checked by
 *   PasswordService inside AuthService.changePassword)
 *
 * The account id is NOT accepted from the client: it comes from the
 * JwtAuthGuard's verified token (req.user.sub), so a user can only
 * change their own password.
 */
export class ChangePasswordDto {
  @ApiProperty({
    description: 'The current password.',
    example: 'current-pass-1A',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  currentPassword: string;

  @ApiProperty({
    description: 'The new password (8-128 characters).',
    example: 'new-pass-1A',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword: string;
}
