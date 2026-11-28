import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { PublicProgramResponseDto } from '../../program/dto/program.dto.js';

export class RecommendationReasonDto {
  @ApiProperty() criterion: string;
  @ApiProperty() weight: number;
  @ApiProperty() contribution: number;
  @ApiProperty() matched: boolean;
  @ApiProperty() reason: string;
}

export class ProgramRecommendationDto {
  @ApiProperty({ type: PublicProgramResponseDto })
  program: PublicProgramResponseDto;
  @ApiProperty() score: number;
  @ApiProperty({ type: [RecommendationReasonDto] })
  reasons: RecommendationReasonDto[];
  @ApiProperty({ type: [String] }) incompleteProfile: string[];
}

export class RecommendationListResponseDto {
  @ApiProperty({ type: [ProgramRecommendationDto] })
  data: ProgramRecommendationDto[];
  @ApiProperty() generatedAt: Date;
}

export class ListRecommendationsQueryDto {
  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;
}
