import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  DEFAULT_RECOMMENDATION_WEIGHTS,
  scoreProgramRecommendation,
  type RecommendationReason,
} from './recommendation.domain.js';

type RecommendationProgram = Prisma.ProgramGetPayload<{
  include: { translations: true; organization: { select: { slug: true } } };
}>;

@Injectable()
export class RecommendationService {
  constructor(private readonly prisma: PrismaService) {}

  async recommendPrograms(accountId: string, limit: number) {
    const now = new Date();
    const profile = await this.prisma.profile.findUnique({
      where: { accountId },
      select: {
        nationality: true,
        studyLevel: true,
        maxBudgetTnd: true,
        interests: true,
        skills: true,
      },
    });
    const programs = await this.prisma.program.findMany({
      where: {
        status: 'PUBLISHED',
        applicationDeadline: { gte: now },
        organization: { status: 'PUBLISHED' },
      },
      include: { translations: true, organization: { select: { slug: true } } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: 200,
    });

    const scored = programs.flatMap((program) => {
      const result = scoreProgramRecommendation({
        profileNationality: profile?.nationality,
        profileStudyLevel: profile?.studyLevel,
        profileMaxBudgetTnd:
          profile?.maxBudgetTnd != null ? Number(profile.maxBudgetTnd) : null,
        profileInterests: profile?.interests ?? [],
        profileSkills: profile?.skills ?? [],
        program: {
          ...program,
          tuitionFeeAmount:
            program.tuitionFeeAmount != null
              ? Number(program.tuitionFeeAmount)
              : null,
        },
        weights: DEFAULT_RECOMMENDATION_WEIGHTS,
        now,
      });
      if (!result) return [];
      return [{ program, ...result }];
    });

    scored.sort(
      (a, b) =>
        b.score - a.score ||
        a.program.applicationDeadline.getTime() -
          b.program.applicationDeadline.getTime() ||
        a.program.id.localeCompare(b.program.id)
    );
    return {
      data: scored.slice(0, limit).map((r) => this.toRecommendation(r)),
      generatedAt: now,
    };
  }

  private toRecommendation(r: {
    program: RecommendationProgram;
    score: number;
    reasons: RecommendationReason[];
    incompleteProfile: string[];
  }) {
    const { organization, ...program } = r.program;
    return {
      program: {
        ...program,
        organization,
        organizationSlug: organization.slug,
        tuitionFeeAmount:
          program.tuitionFeeAmount != null
            ? Number(program.tuitionFeeAmount)
            : null,
      },
      score: r.score,
      reasons: r.reasons,
      incompleteProfile: r.incompleteProfile,
    };
  }
}
