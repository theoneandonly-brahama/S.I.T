import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import {
  ListRecommendationsQueryDto,
  RecommendationListResponseDto,
} from './dto/recommendation.dto.js';
import { RecommendationService } from './recommendation.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('recommendations')
@UseGuards(JwtAuthGuard)
export class RecommendationController {
  constructor(private readonly recommendations: RecommendationService) {}

  @Get('programs')
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  async recommendPrograms(
    @CurrentUser() user: RequestUser,
    @Query() query: ListRecommendationsQueryDto
  ): Promise<RecommendationListResponseDto> {
    const limit = query.limit ?? 10;
    const result = await this.recommendations.recommendPrograms(
      user.sub,
      limit
    );
    return {
      generatedAt: result.generatedAt,
      data: result.data.map(
        ({ program, score, reasons, incompleteProfile }) => ({
          score,
          reasons,
          incompleteProfile,
          program: {
            id: program.id,
            organizationId: program.organizationId,
            organizationSlug: program.organization.slug,
            title: program.title,
            slug: program.slug,
            description: program.description,
            field: program.field,
            level: program.level,
            degree: program.degree,
            eligibilityCriteria: program.eligibilityCriteria,
            teachingLanguage: program.teachingLanguage,
            defaultLocale: program.defaultLocale as 'fr' | 'en' | 'ar',
            translations: program.translations.map(
              (t: {
                locale: string;
                title: string;
                description: string | null;
                field: string;
                level: string;
                degree: string;
                eligibilityCriteria: string;
              }) => ({
                locale: t.locale as 'fr' | 'en' | 'ar',
                title: t.title,
                description: t.description,
                field: t.field,
                level: t.level,
                degree: t.degree,
                eligibilityCriteria: t.eligibilityCriteria,
              })
            ),
            tuitionFeeAmount: program.tuitionFeeAmount?.toString() ?? null,
            tuitionFeeCurrency: program.tuitionFeeCurrency,
            applicationDeadline: program.applicationDeadline,
            status: program.status,
            publishedAt: program.publishedAt,
            isOpen:
              program.applicationDeadline.getTime() >=
              result.generatedAt.getTime(),
          },
        })
      ),
    };
  }
}
