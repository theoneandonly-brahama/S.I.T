import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import type { Program, ProgramTranslation } from '@prisma/client';
import {
  ListPublicProgramsQueryDto,
  PublicProgramListResponseDto,
  PublicProgramResponseDto,
} from './dto/program.dto.js';
import { ProgramService } from './program.service.js';

type PublicProgram = Program & {
  translations: ProgramTranslation[];
  organization: { slug: string };
};

@Controller('public/organizations/:organizationSlug/programs')
export class PublicProgramController {
  constructor(private readonly programs: ProgramService) {}

  @Get()
  async list(
    @Param('organizationSlug') organizationSlug: string,
    @Query() query: ListPublicProgramsQueryDto
  ): Promise<PublicProgramListResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const result = await this.programs.listPublishedByOrganizationSlug(
      organizationSlug,
      {
        limit,
        offset,
        field: query.field,
        level: query.level,
        degree: query.degree,
      }
    );
    return {
      data: result.data.map((program) => this.toResponse(program)),
      total: result.total,
      limit,
      offset,
    };
  }

  @Get(':programSlug')
  async findBySlug(
    @Param('organizationSlug') organizationSlug: string,
    @Param('programSlug') programSlug: string
  ): Promise<PublicProgramResponseDto> {
    const program =
      await this.programs.findPublishedByOrganizationAndProgramSlug(
        organizationSlug,
        programSlug
      );
    if (!program) throw new NotFoundException('Program not found.');
    return this.toResponse(program);
  }

  private toResponse(program: PublicProgram): PublicProgramResponseDto {
    return {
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
      defaultLocale: program.defaultLocale,
      translations: program.translations.map((t) => ({
        locale: t.locale,
        title: t.title,
        description: t.description,
        field: t.field,
        level: t.level,
        degree: t.degree,
        eligibilityCriteria: t.eligibilityCriteria,
      })),
      tuitionFeeAmount:
        program.tuitionFeeAmount === null
          ? null
          : program.tuitionFeeAmount.toFixed(2),
      tuitionFeeCurrency: program.tuitionFeeCurrency,
      applicationDeadline: program.applicationDeadline,
      status: program.status,
      publishedAt: program.publishedAt,
      isOpen:
        program.status === 'PUBLISHED' &&
        program.applicationDeadline.getTime() >= Date.now(),
    };
  }
}
