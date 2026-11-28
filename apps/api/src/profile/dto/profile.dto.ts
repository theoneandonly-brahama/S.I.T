import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * One education entry of the structured curriculum. The shape is
 * intentionally small: it covers the institution, the degree and the
 * period, which is what the profile preview needs. A normalized
 * EducationEntry table can replace it later if reporting or search
 * requires querying individual entries.
 */
export class CurriculumEntryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @ApiProperty({
    description: 'Institution name.',
    example: 'University of Tunis',
  })
  institution: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @ApiProperty({ description: 'Degree title.', example: 'Licence' })
  degree: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({
    description: 'Field of study.',
    example: 'Computer Science',
  })
  field?: string;

  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  @ApiPropertyOptional({
    description: 'Start year of the entry.',
    example: 2020,
  })
  startYear?: number;

  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  @ApiPropertyOptional({ description: 'End year of the entry.', example: 2023 })
  endYear?: number;
}

/**
 * Metadata of an upload attached to a profile slot. The filesystem path
 * and the account relationship are never exposed; the storageKey is the
 * opaque identifier the signed-access endpoint expects.
 */
export class ProfileDocumentDto {
  @ApiProperty({ description: 'Identifier.', example: 'uuid' })
  id: string;
  @ApiProperty({ description: 'Original file name.', example: 'cv.pdf' })
  originalName: string;
  @ApiProperty({ description: 'Opaque storage key.', example: 'a1b2...f0.pdf' })
  storageKey: string;
  @ApiProperty({
    description: 'Verified MIME type.',
    example: 'application/pdf',
  })
  mimeType: string;
  @ApiProperty({ description: 'Size in bytes.', example: 5242880 })
  size: number;
  @ApiProperty({
    description: 'Creation timestamp.',
    example: '2026-11-01T12:00:00.000Z',
  })
  createdAt: Date;
}

/**
 * ProfileResponseDto is the safe representation of a Profile returned
 * to callers. It exposes only profile fields — the account relationship
 * is implicit through the authenticated context.
 */
export class ProfileResponseDto {
  @ApiProperty({ description: 'Identifier.', example: 'uuid' })
  id: string;
  @ApiProperty({ description: 'Owning account id.', example: 'uuid' })
  accountId: string;
  @ApiProperty({ description: 'First name.', example: 'Ada' })
  firstName: string;
  @ApiProperty({ description: 'Last name.', example: 'Lovelace' })
  lastName: string;
  @ApiPropertyOptional({
    description: 'Qualification, e.g. Baccalauréat, Licence.',
    example: 'Licence',
  })
  diploma?: string;
  @ApiPropertyOptional({
    description: 'Institution.',
    example: 'University of Tunis',
  })
  university?: string;
  @ApiPropertyOptional({ description: 'Nationality.', example: 'Tunisian' })
  nationality?: string;
  @ApiPropertyOptional({
    description: 'Current or target study level.',
    example: 'Licence',
  })
  studyLevel?: string;
  @ApiPropertyOptional({
    description: 'Maximum annual budget in TND.',
    example: 5000,
  })
  maxBudgetTnd?: number;
  @ApiPropertyOptional({
    description: 'Academic/professional interests.',
    example: ['AI', 'Data Science'],
  })
  interests: string[];
  @ApiProperty({ description: 'Skills list.', example: ['React', 'Python'] })
  skills: string[];
  @ApiProperty({
    description: 'Profile/portfolio links.',
    example: ['https://example.com'],
  })
  links: string[];
  @ApiPropertyOptional({
    description: 'Curriculum entries.',
    example: [{ institution: 'University of Tunis', degree: 'Licence' }],
  })
  curriculum?: CurriculumEntryDto[];
  @ApiPropertyOptional({ description: 'Attached profile photo reference.' })
  photo?: ProfileDocumentDto;
  @ApiPropertyOptional({ description: 'Attached CV reference.' })
  cv?: ProfileDocumentDto;
  @ApiPropertyOptional({
    description: 'Banner colour as #rrggbb hex (mid-tone).',
    example: '#c8102e',
  })
  bannerColor?: string;
  @ApiPropertyOptional({ description: 'Attached diploma document reference.' })
  diplomaDocument?: ProfileDocumentDto;
  @ApiProperty({
    description: 'Attached certification documents.',
    type: () => [Object],
  })
  certifications: ProfileDocumentDto[];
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

/**
 * CreateProfileDto is the input for creating a profile.
 *
 * Every field carries an explicit class-validator decorator because the
 * global ValidationPipe runs with `whitelist: true`: properties without
 * decorators are silently stripped from the payload.
 *
 * Document ids are references to uploads already owned by the account.
 * The service re-checks ownership, MIME type and size before attaching
 * them; the upload's advisory purpose is not part of the check.
 */
export class CreateProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiProperty({ description: 'First name.', example: 'Ada' })
  firstName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiProperty({ description: 'Last name.', example: 'Lovelace' })
  lastName: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({
    description: 'Qualification, e.g. Baccalauréat, Licence.',
    example: 'Licence',
  })
  diploma?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({
    description: 'Institution.',
    example: 'University of Tunis',
  })
  university?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({ description: 'Nationality.', example: 'Tunisian' })
  nationality?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({
    description: 'Current or target study level.',
    example: 'Licence',
  })
  studyLevel?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  @ApiPropertyOptional({
    description: 'Maximum annual budget in TND.',
    example: 5000,
  })
  maxBudgetTnd?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(60, { each: true })
  @ApiPropertyOptional({
    description: 'Academic/professional interests.',
    example: ['AI', 'Data Science'],
  })
  interests?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  @ApiPropertyOptional({
    description: 'Skills list.',
    example: ['React', 'Python'],
  })
  skills?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false,
    },
    { each: true }
  )
  @MaxLength(2048, { each: true })
  @ApiPropertyOptional({
    description: 'Profile/portfolio links (http/https).',
    example: ['https://example.com'],
  })
  links?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CurriculumEntryDto)
  @ApiPropertyOptional({
    description: 'Curriculum entries.',
    example: [{ institution: 'University of Tunis', degree: 'Licence' }],
  })
  curriculum?: CurriculumEntryDto[];

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    description: 'Upload id for the profile photo (null detaches).',
    example: 'uuid',
  })
  photoUploadId?: string | null;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    description: 'Upload id for the CV (null detaches).',
    example: 'uuid',
  })
  cvUploadId?: string | null;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    description: 'Upload id for the diploma document (null detaches).',
    example: 'uuid',
  })
  diplomaUploadId?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({
    description: 'Upload ids for certification documents.',
    example: ['uuid'],
  })
  certificationUploadIds?: string[];

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'bannerColor must be a six-digit hex colour such as #c8102e.',
  })
  bannerColor?: string | null;
}

/**
 * UpdateProfileDto is the input for updating a profile. All fields are
 * optional so callers can patch individual fields. Sending
 * `photoUploadId: null`, `cvUploadId: null` or `diplomaUploadId: null`
 * detaches the corresponding document; omitting the field leaves it
 * unchanged. `certificationUploadIds` replaces the full certification
 * set when provided.
 */
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({
    description: 'Qualification, e.g. Baccalauréat, Licence.',
    example: 'Licence',
  })
  diploma?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({
    description: 'Institution.',
    example: 'University of Tunis',
  })
  university?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({ description: 'Nationality.', example: 'Tunisian' })
  nationality?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({
    description: 'Current or target study level.',
    example: 'Licence',
  })
  studyLevel?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000)
  @ApiPropertyOptional({
    description: 'Maximum annual budget in TND.',
    example: 5000,
  })
  maxBudgetTnd?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(60, { each: true })
  @ApiPropertyOptional({
    description: 'Academic/professional interests.',
    example: ['AI', 'Data Science'],
  })
  interests?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(50, { each: true })
  @ApiPropertyOptional({
    description: 'Skills list.',
    example: ['React', 'Python'],
  })
  skills?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
      require_tld: false,
    },
    { each: true }
  )
  @MaxLength(2048, { each: true })
  @ApiPropertyOptional({
    description: 'Profile/portfolio links (http/https).',
    example: ['https://example.com'],
  })
  links?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CurriculumEntryDto)
  @ApiPropertyOptional({
    description: 'Curriculum entries.',
    example: [{ institution: 'University of Tunis', degree: 'Licence' }],
  })
  curriculum?: CurriculumEntryDto[];

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    description: 'Upload id for the profile photo (null detaches).',
    example: 'uuid',
  })
  photoUploadId?: string | null;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    description: 'Upload id for the CV (null detaches).',
    example: 'uuid',
  })
  cvUploadId?: string | null;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    description: 'Upload id for the diploma document (null detaches).',
    example: 'uuid',
  })
  diplomaUploadId?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  @ApiPropertyOptional({
    description: 'Upload ids for certification documents.',
    example: ['uuid'],
  })
  certificationUploadIds?: string[];

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9a-fA-F]{6}$/, {
    message: 'bannerColor must be a six-digit hex colour such as #c8102e.',
  })
  bannerColor?: string | null;
}
