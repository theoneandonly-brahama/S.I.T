import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import {
  FAVORITE_TARGET_TYPES,
  type FavoriteTargetType,
} from '../favorite.domain.js';

export class CreateFavoriteDto {
  @ApiProperty({ enum: FAVORITE_TARGET_TYPES })
  @IsIn(FAVORITE_TARGET_TYPES)
  targetType: FavoriteTargetType;
  @ApiProperty() @IsString() targetId: string;
}

export class FavoriteResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() accountId: string;
  @ApiProperty({ enum: FAVORITE_TARGET_TYPES }) targetType: FavoriteTargetType;
  @ApiProperty() targetId: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiPropertyOptional({ type: Date, nullable: true }) deletedAt: Date | null;
}

export class FavoriteListResponseDto {
  @ApiProperty({ type: [FavoriteResponseDto] }) data: FavoriteResponseDto[];
  @ApiProperty() total: number;
  @ApiProperty() limit: number;
  @ApiProperty() offset: number;
}

export class FavoriteDeltaResponseDto {
  @ApiProperty({ type: [FavoriteResponseDto] }) data: FavoriteResponseDto[];
  @ApiProperty() nextSince: string;
}

export class ListFavoritesQueryDto {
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
  @ApiPropertyOptional() @IsOptional() @IsDateString() since?: string;
}

export class ResolveFavoritesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  ids: string[];
}

export class ResolvedFavoriteDto {
  @ApiProperty() favoriteId: string;
  @ApiProperty({ enum: FAVORITE_TARGET_TYPES }) targetType: FavoriteTargetType;
  @ApiProperty() targetId: string;
  @ApiPropertyOptional({ type: String, nullable: true }) name: string | null;
  @ApiPropertyOptional({ type: String, nullable: true }) href: string | null;
  @ApiProperty() available: boolean;
}

export class ResolveFavoritesResponseDto {
  @ApiProperty({ type: [ResolvedFavoriteDto] }) data: ResolvedFavoriteDto[];
}
