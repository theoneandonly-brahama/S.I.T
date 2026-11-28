import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';

/**
 * RegisterDto is the request body for POST /auth/register.
 *
 * Validation rules:
 * - email: required, must be a valid email format
 * - password: required, 8-128 characters (matches PasswordService policy)
 *
 * Deliberately NO role field: the role is assigned server-side
 * (default STUDENT). Accepting a client-supplied role would allow
 * privilege escalation (e.g. registering as PLATFORM_STAFF).
 * Staff/adviser accounts are created through a separate, authorized flow.
 */
export class RegisterDto {
  @ApiProperty({
    description:
      'The email address for the new account. A confirmation token is issued to it.',
    example: 'student@university.tn',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description:
      'The password (8-128 characters). The role is assigned server-side (STUDENT).',
    example: 'Str0ngPass!23',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;
}
