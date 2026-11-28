import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  ORGANIZATION_ACCREDITATION_MAX_LENGTH,
  ORGANIZATION_ACCREDITATIONS_MAX_ITEMS,
  ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH,
  ORGANIZATION_DESCRIPTION_MAX_LENGTH,
  ORGANIZATION_LOCALES,
  ORGANIZATION_LOCATION_MAX_LENGTH,
  ORGANIZATION_NAME_MAX_LENGTH,
  ORGANIZATION_SLUG_MAX_LENGTH,
  ORGANIZATION_TYPES,
  ORGANIZATION_WEBSITE_URL_MAX_LENGTH,
  type OrganizationLocale,
  type OrganizationStatus,
  type OrganizationType,
} from '../organization.domain.js';

export class OrganizationTranslationDto {
  @ApiProperty({ enum: ORGANIZATION_LOCALES })
  @IsIn(ORGANIZATION_LOCALES)
  locale: OrganizationLocale;

  @ApiProperty({ maxLength: ORGANIZATION_NAME_MAX_LENGTH })
  @IsString()
  @MinLength(1)
  @MaxLength(ORGANIZATION_NAME_MAX_LENGTH)
  name: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: ORGANIZATION_DESCRIPTION_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ORGANIZATION_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
}

export class OrganizationTranslationResponseDto {
  @ApiProperty({ enum: ORGANIZATION_LOCALES }) locale: OrganizationLocale;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ type: String, nullable: true }) description:
    string | null;
}

export class CreateOrganizationDto {
  @ApiProperty({
    description: 'Organization display name.',
    maxLength: ORGANIZATION_NAME_MAX_LENGTH,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(ORGANIZATION_NAME_MAX_LENGTH)
  name: string;

  @ApiPropertyOptional({
    description: 'URL-safe slug. Derived from name when omitted.',
    maxLength: ORGANIZATION_SLUG_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(ORGANIZATION_SLUG_MAX_LENGTH)
  slug?: string;

  @ApiPropertyOptional({
    description: 'Public showcase description.',
    maxLength: ORGANIZATION_DESCRIPTION_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ORGANIZATION_DESCRIPTION_MAX_LENGTH)
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Public contact email.',
    maxLength: ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH)
  contactEmail?: string | null;

  @ApiPropertyOptional({
    description: 'Public website URL (http/https).',
    maxLength: ORGANIZATION_WEBSITE_URL_MAX_LENGTH,
  })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(ORGANIZATION_WEBSITE_URL_MAX_LENGTH)
  websiteUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Location/city/country label.',
    maxLength: ORGANIZATION_LOCATION_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ORGANIZATION_LOCATION_MAX_LENGTH)
  location?: string | null;

  @ApiPropertyOptional({
    description: 'Accreditation labels.',
    type: [String],
    maxItems: ORGANIZATION_ACCREDITATIONS_MAX_ITEMS,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ORGANIZATION_ACCREDITATIONS_MAX_ITEMS)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(ORGANIZATION_ACCREDITATION_MAX_LENGTH, { each: true })
  accreditations?: string[];

  @ApiPropertyOptional({ enum: ORGANIZATION_TYPES, default: 'UNIVERSITY' })
  @IsOptional()
  @IsIn(ORGANIZATION_TYPES)
  organizationType?: OrganizationType;

  @ApiPropertyOptional({
    description: 'Owned ORGANIZATION_LOGO upload id.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  logoUploadId?: string | null;

  @ApiPropertyOptional({ enum: ORGANIZATION_LOCALES, default: 'fr' })
  @IsOptional()
  @IsIn(ORGANIZATION_LOCALES)
  defaultLocale?: OrganizationLocale;

  @ApiPropertyOptional({ type: [OrganizationTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrganizationTranslationDto)
  translations?: OrganizationTranslationDto[];
}

export class OrganizationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  contactEmail: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  websiteUrl: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  location: string | null;

  @ApiProperty({ type: [String] })
  accreditations: string[];

  @ApiProperty({ enum: ORGANIZATION_TYPES })
  organizationType: OrganizationType;

  @ApiProperty({ enum: ORGANIZATION_LOCALES })
  defaultLocale: OrganizationLocale;

  @ApiProperty({ type: [OrganizationTranslationResponseDto] })
  translations: OrganizationTranslationResponseDto[];

  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
  status: OrganizationStatus;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  logoUploadId: string | null;

  @ApiProperty({ format: 'uuid' })
  createdByAccountId: string;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  publishedAt: Date | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional({
    description: 'Organization display name.',
    maxLength: ORGANIZATION_NAME_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(ORGANIZATION_NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    description: 'URL-safe slug.',
    maxLength: ORGANIZATION_SLUG_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(ORGANIZATION_SLUG_MAX_LENGTH)
  slug?: string;

  @ApiPropertyOptional({
    description: 'Public showcase description.',
    maxLength: ORGANIZATION_DESCRIPTION_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ORGANIZATION_DESCRIPTION_MAX_LENGTH)
  description?: string | null;

  @ApiPropertyOptional({
    description: 'Public contact email.',
    maxLength: ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH,
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(ORGANIZATION_CONTACT_EMAIL_MAX_LENGTH)
  contactEmail?: string | null;

  @ApiPropertyOptional({
    description: 'Public website URL (http/https).',
    maxLength: ORGANIZATION_WEBSITE_URL_MAX_LENGTH,
  })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(ORGANIZATION_WEBSITE_URL_MAX_LENGTH)
  websiteUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Location/city/country label.',
    maxLength: ORGANIZATION_LOCATION_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(ORGANIZATION_LOCATION_MAX_LENGTH)
  location?: string | null;

  @ApiPropertyOptional({
    description: 'Accreditation labels.',
    type: [String],
    maxItems: ORGANIZATION_ACCREDITATIONS_MAX_ITEMS,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ORGANIZATION_ACCREDITATIONS_MAX_ITEMS)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(ORGANIZATION_ACCREDITATION_MAX_LENGTH, { each: true })
  accreditations?: string[];

  @ApiPropertyOptional({ enum: ORGANIZATION_TYPES })
  @IsOptional()
  @IsIn(ORGANIZATION_TYPES)
  organizationType?: OrganizationType;

  @ApiPropertyOptional({
    description: 'Owned ORGANIZATION_LOGO upload id. Null clears logo.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  logoUploadId?: string | null;

  @ApiPropertyOptional({ enum: ORGANIZATION_LOCALES })
  @IsOptional()
  @IsIn(ORGANIZATION_LOCALES)
  defaultLocale?: OrganizationLocale;

  @ApiPropertyOptional({ type: [OrganizationTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrganizationTranslationDto)
  translations?: OrganizationTranslationDto[];
}

export class PublicOrganizationResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  slug: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  contactEmail: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  websiteUrl: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  location: string | null;

  @ApiProperty({ type: [String] })
  accreditations: string[];

  @ApiProperty({ enum: ORGANIZATION_TYPES })
  organizationType: OrganizationType;

  @ApiProperty({ enum: ORGANIZATION_LOCALES })
  defaultLocale: OrganizationLocale;

  @ApiProperty({ type: [OrganizationTranslationResponseDto] })
  translations: OrganizationTranslationResponseDto[];

  @ApiProperty({ enum: ['PUBLISHED'] })
  status: OrganizationStatus;

  @ApiPropertyOptional({ type: String, nullable: true })
  logoUrl: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  publishedAt: Date | null;
}

export class ListPublicOrganizationsQueryDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class PublicOrganizationListResponseDto {
  @ApiProperty({ type: [PublicOrganizationResponseDto] })
  data: PublicOrganizationResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  offset: number;
}

export class ListOrganizationsQueryDto {
  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}

export class OrganizationListResponseDto {
  @ApiProperty({ type: [OrganizationResponseDto] })
  data: OrganizationResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  offset: number;
}
