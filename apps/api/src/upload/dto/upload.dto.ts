import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { UploadPurpose } from '@prisma/client';

/**
 * UploadFileDto is the multipart text body for POST /upload.
 * `purpose` selects the slot policy; omitting it means GENERAL.
 */
export class UploadFileDto {
  @ApiPropertyOptional({
    description:
      'Slot policy: GENERAL (default), PROFILE_PHOTO, PROFILE_CV, ' +
      'VERIFICATION_IDENTITY, VERIFICATION_DIPLOMA or ORGANIZATION_LOGO.',
    example: 'GENERAL',
    enum: Object.values(UploadPurpose),
  })
  @IsOptional()
  @IsEnum(UploadPurpose)
  purpose?: UploadPurpose;
}

/**
 * UploadResponseDto is the safe representation of an Upload returned
 * to callers after a successful upload. It exposes metadata but not
 * the filesystem path (which is internal).
 */
export class UploadResponseDto {
  @ApiProperty({ description: 'Upload identifier.', example: 'uuid' })
  id: string;
  @ApiProperty({ description: 'Owning account id.', example: 'uuid' })
  accountId: string;
  @ApiProperty({ description: 'Original file name.', example: 'cv.pdf' })
  originalName: string;
  @ApiProperty({
    description: 'Opaque storage key used to reference the file.',
    example: 'a1b2...f0.pdf',
  })
  storageKey: string;
  @ApiProperty({
    description: 'Verified MIME type.',
    example: 'application/pdf',
  })
  mimeType: string;
  @ApiProperty({ description: 'Size in bytes.', example: 5242880 })
  size: number;
  @ApiPropertyOptional({
    description: 'SHA-256 of the stored bytes, computed at upload time.',
    example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  })
  checksum?: string | null;
  @ApiProperty({
    description: 'Slot policy chosen at upload.',
    example: 'GENERAL',
    enum: Object.values(UploadPurpose),
  })
  purpose: UploadPurpose;
  @ApiProperty({
    description: 'Creation timestamp.',
    example: '2026-11-01T12:00:00.000Z',
  })
  createdAt: Date;
}

/**
 * UploadSignedAccessDto is returned when requesting access to a private
 * upload. `downloadUrl` is issued by the object store and expires after a
 * short window; no local streaming endpoint is involved.
 */
export class UploadSignedAccessDto {
  @ApiProperty({ description: 'Upload identifier.', example: 'uuid' })
  id: string;
  accountId: string;
  originalName: string;
  storageKey: string;
  mimeType: string;
  size: number;
  @ApiPropertyOptional({
    description: 'SHA-256 of the stored bytes, computed at upload time.',
    example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  })
  checksum?: string | null;
  purpose: UploadPurpose;
  @ApiProperty({
    description: 'Provider-issued pre-signed GET URL.',
    example:
      'https://objects.example.com/sit-uploads/key.pdf?X-Amz-Expires=900',
  })
  downloadUrl: string;
  @ApiProperty({
    description: 'Pre-signed URL expiry timestamp.',
    example: '2026-11-01T12:15:00.000Z',
  })
  expiresAt: Date;
}

/**
 * Allowed MIME types for general uploads. Keep this conservative:
 * images and PDFs only. Executables, scripts, and archives are rejected.
 * Profile slots narrow this further in `upload.constants.ts`.
 */
export const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];
