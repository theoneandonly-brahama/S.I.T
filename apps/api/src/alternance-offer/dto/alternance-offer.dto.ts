import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
  ALTERNANCE_CONTRACT_TYPES,
  ALTERNANCE_OFFER_STATUSES,
  OFFER_DESCRIPTION_MAX,
  OFFER_LOCALES,
  OFFER_LOCATION_MAX,
  OFFER_SKILL_MAX,
  OFFER_SKILLS_MAX,
  OFFER_SLUG_MAX,
  OFFER_TITLE_MAX,
  type AlternanceContractType,
  type AlternanceOfferStatus,
  type OfferLocale,
} from '../alternance-offer.domain.js';

export class AlternanceOfferTranslationDto {
  @ApiProperty({ enum: OFFER_LOCALES })
  @IsIn(OFFER_LOCALES)
  locale: OfferLocale;
  @ApiProperty({ maxLength: OFFER_TITLE_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_TITLE_MAX)
  title: string;
  @ApiProperty({ maxLength: OFFER_DESCRIPTION_MAX })
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_DESCRIPTION_MAX)
  description: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(OFFER_LOCATION_MAX)
  location?: string | null;
}

export class AlternanceOfferTranslationResponseDto {
  @ApiProperty({ enum: OFFER_LOCALES }) locale: OfferLocale;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiPropertyOptional({ type: String, nullable: true }) location:
    string | null;
}

export class CreateAlternanceOfferDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_TITLE_MAX)
  title: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_SLUG_MAX)
  slug: string;
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_DESCRIPTION_MAX)
  description: string;
  @ApiProperty({ enum: ALTERNANCE_CONTRACT_TYPES })
  @IsIn(ALTERNANCE_CONTRACT_TYPES)
  contractType: AlternanceContractType;
  @ApiProperty() @IsDateString() startDate: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsDateString()
  endDate?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(OFFER_LOCATION_MAX)
  location?: string | null;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(OFFER_SKILLS_MAX)
  @IsString({ each: true })
  @MaxLength(OFFER_SKILL_MAX, { each: true })
  skills?: string[];
  @ApiPropertyOptional({ enum: OFFER_LOCALES, default: 'fr' })
  @IsOptional()
  @IsIn(OFFER_LOCALES)
  defaultLocale?: OfferLocale;
  @ApiPropertyOptional({ type: [AlternanceOfferTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlternanceOfferTranslationDto)
  translations?: AlternanceOfferTranslationDto[];
}

export class UpdateAlternanceOfferDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_TITLE_MAX)
  title?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_SLUG_MAX)
  slug?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(OFFER_DESCRIPTION_MAX)
  description?: string;
  @ApiPropertyOptional({ enum: ALTERNANCE_CONTRACT_TYPES })
  @IsOptional()
  @IsIn(ALTERNANCE_CONTRACT_TYPES)
  contractType?: AlternanceContractType;
  @ApiPropertyOptional() @IsOptional() @IsDateString() startDate?: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsDateString()
  endDate?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(OFFER_LOCATION_MAX)
  location?: string | null;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(OFFER_SKILLS_MAX)
  @IsString({ each: true })
  @MaxLength(OFFER_SKILL_MAX, { each: true })
  skills?: string[];
  @ApiPropertyOptional({ enum: OFFER_LOCALES })
  @IsOptional()
  @IsIn(OFFER_LOCALES)
  defaultLocale?: OfferLocale;
  @ApiPropertyOptional({ type: [AlternanceOfferTranslationDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AlternanceOfferTranslationDto)
  translations?: AlternanceOfferTranslationDto[];
}

export class AlternanceOfferResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() organizationId: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: ALTERNANCE_CONTRACT_TYPES })
  contractType: AlternanceContractType;
  @ApiProperty() startDate: Date;
  @ApiPropertyOptional({ type: Date, nullable: true }) endDate: Date | null;
  @ApiPropertyOptional({ type: String, nullable: true }) location:
    string | null;
  @ApiProperty({ type: [String] }) skills: string[];
  @ApiProperty({ enum: ALTERNANCE_OFFER_STATUSES })
  status: AlternanceOfferStatus;
  @ApiProperty({ enum: OFFER_LOCALES }) defaultLocale: OfferLocale;
  @ApiProperty({ type: [AlternanceOfferTranslationResponseDto] })
  translations: AlternanceOfferTranslationResponseDto[];
  @ApiProperty() createdByAccountId: string;
  @ApiPropertyOptional({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class PublicAlternanceOfferResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() organizationId: string;
  @ApiProperty() organizationSlug: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: ALTERNANCE_CONTRACT_TYPES })
  contractType: AlternanceContractType;
  @ApiProperty() startDate: Date;
  @ApiPropertyOptional({ type: Date, nullable: true }) endDate: Date | null;
  @ApiPropertyOptional({ type: String, nullable: true }) location:
    string | null;
  @ApiProperty({ type: [String] }) skills: string[];
  @ApiProperty({ enum: ALTERNANCE_OFFER_STATUSES })
  status: AlternanceOfferStatus;
  @ApiProperty({ enum: OFFER_LOCALES }) defaultLocale: OfferLocale;
  @ApiProperty({ type: [AlternanceOfferTranslationResponseDto] })
  translations: AlternanceOfferTranslationResponseDto[];
  @ApiPropertyOptional({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty() isOpen: boolean;
}

export class AlternanceOfferListResponseDto {
  @ApiProperty({ type: [AlternanceOfferResponseDto] })
  data: AlternanceOfferResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}

export class PublicAlternanceOfferListResponseDto {
  @ApiProperty({ type: [PublicAlternanceOfferResponseDto] })
  data: PublicAlternanceOfferResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}

export class ListAlternanceOffersQueryDto {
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
