import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  PROGRAM_DEGREE_MAX_LENGTH,
  PROGRAM_DESCRIPTION_MAX_LENGTH,
  PROGRAM_ELIGIBILITY_MAX_LENGTH,
  PROGRAM_FIELD_MAX_LENGTH,
  PROGRAM_LEVEL_MAX_LENGTH,
  PROGRAM_LOCALES,
  PROGRAM_SLUG_MAX_LENGTH,
  PROGRAM_STATUSES,
  PROGRAM_TEACHING_LANGUAGE_MAX_LENGTH,
  PROGRAM_TITLE_MAX_LENGTH,
  type ProgramLocale,
  type ProgramStatus,
} from '../program.domain.js';

export class ProgramTranslationDto {
  @ApiProperty({ enum: PROGRAM_LOCALES })
  @IsIn(PROGRAM_LOCALES)
  locale: ProgramLocale;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_TITLE_MAX_LENGTH)
  title: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_FIELD_MAX_LENGTH)
  field: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_LEVEL_MAX_LENGTH)
  level: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_DEGREE_MAX_LENGTH)
  degree: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_ELIGIBILITY_MAX_LENGTH)
  eligibilityCriteria: string;
}

export class CreateProgramDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_TITLE_MAX_LENGTH)
  title: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_SLUG_MAX_LENGTH)
  slug?: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_FIELD_MAX_LENGTH)
  field: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_LEVEL_MAX_LENGTH)
  level: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_DEGREE_MAX_LENGTH)
  degree: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_ELIGIBILITY_MAX_LENGTH)
  eligibilityCriteria: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_TEACHING_LANGUAGE_MAX_LENGTH)
  teachingLanguage: string;
  @ApiPropertyOptional({ enum: PROGRAM_LOCALES, default: 'fr' })
  @IsOptional()
  @IsIn(PROGRAM_LOCALES)
  defaultLocale?: ProgramLocale;
  @ApiPropertyOptional({ type: [ProgramTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProgramTranslationDto)
  translations?: ProgramTranslationDto[];
  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  tuitionFeeAmount?: number | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  tuitionFeeCurrency?: string | null;
  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  applicationDeadline: string;
}

export class UpdateProgramDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_TITLE_MAX_LENGTH)
  title?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_SLUG_MAX_LENGTH)
  slug?: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_DESCRIPTION_MAX_LENGTH)
  description?: string | null;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_FIELD_MAX_LENGTH)
  field?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_LEVEL_MAX_LENGTH)
  level?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_DEGREE_MAX_LENGTH)
  degree?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_ELIGIBILITY_MAX_LENGTH)
  eligibilityCriteria?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(PROGRAM_TEACHING_LANGUAGE_MAX_LENGTH)
  teachingLanguage?: string;
  @ApiPropertyOptional({ enum: PROGRAM_LOCALES })
  @IsOptional()
  @IsIn(PROGRAM_LOCALES)
  defaultLocale?: ProgramLocale;
  @ApiPropertyOptional({ type: [ProgramTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProgramTranslationDto)
  translations?: ProgramTranslationDto[];
  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  tuitionFeeAmount?: number | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  tuitionFeeCurrency?: string | null;
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  applicationDeadline?: string;
}

export class ProgramTranslationResponseDto {
  @ApiProperty({ enum: PROGRAM_LOCALES }) locale: ProgramLocale;
  @ApiProperty() title: string;
  @ApiPropertyOptional({ type: String, nullable: true }) description:
    string | null;
  @ApiProperty() field: string;
  @ApiProperty() level: string;
  @ApiProperty() degree: string;
  @ApiProperty() eligibilityCriteria: string;
}

export class ProgramResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) organizationId: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiPropertyOptional({ type: String, nullable: true }) description:
    string | null;
  @ApiProperty() field: string;
  @ApiProperty() level: string;
  @ApiProperty() degree: string;
  @ApiProperty() eligibilityCriteria: string;
  @ApiProperty() teachingLanguage: string;
  @ApiProperty({ enum: PROGRAM_LOCALES }) defaultLocale: ProgramLocale;
  @ApiProperty({ type: [ProgramTranslationResponseDto] })
  translations: ProgramTranslationResponseDto[];
  @ApiPropertyOptional({ type: String, nullable: true }) tuitionFeeAmount:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) tuitionFeeCurrency:
    string | null;
  @ApiProperty({ format: 'date-time' }) applicationDeadline: Date;
  @ApiProperty({ enum: PROGRAM_STATUSES }) status: ProgramStatus;
  @ApiProperty({ format: 'uuid' }) createdByAccountId: string;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  publishedAt: Date | null;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
}

export class ProgramPublicationReadinessResponseDto {
  @ApiProperty() ready: boolean;
  @ApiProperty({ type: [String] }) errors: string[];
}

export class ListPublicProgramsQueryDto {
  @ApiPropertyOptional({ default: 20, maximum: 100 })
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

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_FIELD_MAX_LENGTH)
  field?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_LEVEL_MAX_LENGTH)
  level?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(PROGRAM_DEGREE_MAX_LENGTH)
  degree?: string;
}

export class PublicProgramResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) organizationId: string;
  @ApiProperty() organizationSlug: string;
  @ApiProperty() title: string;
  @ApiProperty() slug: string;
  @ApiPropertyOptional({ type: String, nullable: true }) description:
    string | null;
  @ApiProperty() field: string;
  @ApiProperty() level: string;
  @ApiProperty() degree: string;
  @ApiProperty() eligibilityCriteria: string;
  @ApiProperty() teachingLanguage: string;
  @ApiProperty({ enum: PROGRAM_LOCALES }) defaultLocale: ProgramLocale;
  @ApiProperty({ type: [ProgramTranslationResponseDto] })
  translations: ProgramTranslationResponseDto[];
  @ApiPropertyOptional({ type: String, nullable: true }) tuitionFeeAmount:
    string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) tuitionFeeCurrency:
    string | null;
  @ApiProperty({ format: 'date-time' }) applicationDeadline: Date;
  @ApiProperty({ enum: PROGRAM_STATUSES }) status: ProgramStatus;
  @ApiPropertyOptional({ type: String, nullable: true, format: 'date-time' })
  publishedAt: Date | null;
  @ApiProperty() isOpen: boolean;
}

export class PublicProgramListResponseDto {
  @ApiProperty({ type: [PublicProgramResponseDto] })
  data: PublicProgramResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}

export class ListProgramsQueryDto {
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

export class ProgramListResponseDto {
  @ApiProperty({ type: [ProgramResponseDto] }) data: ProgramResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}

export class SearchPublicProgramsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() q?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() field?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() level?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() degree?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() language?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() minPrice?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() maxPrice?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() deadlineBefore?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() deadlineAfter?: string;
  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
  @ApiPropertyOptional() @IsOptional() @IsString() cursor?: string;
}

export class ProgramSearchResponseDto {
  @ApiProperty({ type: [PublicProgramResponseDto] })
  data: PublicProgramResponseDto[];
  @ApiPropertyOptional({ type: String, nullable: true }) nextCursor:
    string | null;
  @ApiProperty() limit: number;
}
