import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  SCH_LOCALES,
  SCH_SHORT_MAX,
  SCH_SLUG_MAX,
  SCH_TEXT_MAX,
  SCH_TITLE_MAX,
  SCH_URL_MAX,
  SCHOLARSHIP_STATUSES,
  type SchLocale,
  type ScholarshipStatus,
} from '../scholarship.domain.js';

export class ScholarshipTranslationDto {
  @ApiProperty({ enum: SCH_LOCALES }) @IsIn(SCH_LOCALES) locale: SchLocale;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TITLE_MAX)
  title: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TEXT_MAX)
  description: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TEXT_MAX)
  eligibilityCriteria: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_SHORT_MAX)
  amount?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_SHORT_MAX)
  coverage?: string | null;
}

export class ScholarshipTranslationResponseDto extends ScholarshipTranslationDto {}

export class CreateScholarshipDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TITLE_MAX)
  title: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_SLUG_MAX)
  slug: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TEXT_MAX)
  description: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TEXT_MAX)
  eligibilityCriteria: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_SHORT_MAX)
  amount?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_SHORT_MAX)
  coverage?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsDateString()
  openingDate?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsDateString()
  closingDate?: string | null;
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isExternal?: boolean;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_URL_MAX)
  externalUrl?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  organizationId?: string | null;
  @ApiPropertyOptional({ enum: SCH_LOCALES, default: 'fr' })
  @IsOptional()
  @IsIn(SCH_LOCALES)
  defaultLocale?: SchLocale;
  @ApiPropertyOptional({ type: [ScholarshipTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScholarshipTranslationDto)
  translations?: ScholarshipTranslationDto[];
}

export class UpdateScholarshipDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TITLE_MAX)
  title?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_SLUG_MAX)
  slug?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TEXT_MAX)
  description?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(SCH_TEXT_MAX)
  eligibilityCriteria?: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_SHORT_MAX)
  amount?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_SHORT_MAX)
  coverage?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsDateString()
  openingDate?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsDateString()
  closingDate?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isExternal?: boolean;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(SCH_URL_MAX)
  externalUrl?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  organizationId?: string | null;
  @ApiPropertyOptional({ enum: SCH_LOCALES })
  @IsOptional()
  @IsIn(SCH_LOCALES)
  defaultLocale?: SchLocale;
  @ApiPropertyOptional({ type: [ScholarshipTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScholarshipTranslationDto)
  translations?: ScholarshipTranslationDto[];
}

export class ScholarshipResponseDto {
  @ApiProperty() id: string;
  @ApiPropertyOptional({ type: String, nullable: true }) organizationId:
    string | null;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty() eligibilityCriteria: string;
  @ApiPropertyOptional({ type: String, nullable: true }) amount: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) coverage:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) currency:
    string | null;
  @ApiPropertyOptional({ type: Date, nullable: true }) openingDate: Date | null;
  @ApiPropertyOptional({ type: Date, nullable: true }) closingDate: Date | null;
  @ApiProperty() isExternal: boolean;
  @ApiPropertyOptional({ type: String, nullable: true }) externalUrl:
    string | null;
  @ApiProperty({ enum: SCHOLARSHIP_STATUSES }) status: ScholarshipStatus;
  @ApiProperty({ enum: SCH_LOCALES }) defaultLocale: SchLocale;
  @ApiProperty({ type: [ScholarshipTranslationResponseDto] })
  translations: ScholarshipTranslationResponseDto[];
  @ApiProperty() createdByAccountId: string;
  @ApiPropertyOptional({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
export class PublicScholarshipResponseDto {
  @ApiProperty() id: string;
  @ApiPropertyOptional({ type: String, nullable: true }) organizationId:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) organizationSlug:
    string | null;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty() eligibilityCriteria: string;
  @ApiPropertyOptional({ type: String, nullable: true }) amount: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) coverage:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) currency:
    string | null;
  @ApiPropertyOptional({ type: Date, nullable: true }) openingDate: Date | null;
  @ApiPropertyOptional({ type: Date, nullable: true }) closingDate: Date | null;
  @ApiProperty() isExternal: boolean;
  @ApiPropertyOptional({ type: String, nullable: true }) externalUrl:
    string | null;
  @ApiProperty({ enum: SCHOLARSHIP_STATUSES }) status: ScholarshipStatus;
  @ApiProperty({ enum: SCH_LOCALES }) defaultLocale: SchLocale;
  @ApiProperty({ type: [ScholarshipTranslationResponseDto] })
  translations: ScholarshipTranslationResponseDto[];
  @ApiPropertyOptional({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty() isOpen: boolean;
}
export class ScholarshipListResponseDto {
  @ApiProperty({ type: [ScholarshipResponseDto] })
  data: ScholarshipResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}
export class PublicScholarshipListResponseDto {
  @ApiProperty({ type: [PublicScholarshipResponseDto] })
  data: PublicScholarshipResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}
export class ListScholarshipsQueryDto {
  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number = 0;
}
