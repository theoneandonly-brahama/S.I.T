import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Program, ProgramTranslation } from '@prisma/client';
import {
  ProgramSearchResponseDto,
  PublicProgramResponseDto,
  SearchPublicProgramsQueryDto,
} from './dto/program.dto.js';
import { ProgramService } from './program.service.js';

type PublicProgram = Program & {
  translations: ProgramTranslation[];
  organization: { slug: string };
};

@Controller('public/programs')
export class PublicProgramSearchController {
  constructor(private readonly programs: ProgramService) {}

  @Get('search')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async search(
    @Query() query: SearchPublicProgramsQueryDto
  ): Promise<ProgramSearchResponseDto> {
    const limit = query.limit ?? 20;
    const result = await this.programs.searchPublished({ ...query, limit });
    return {
      data: result.data.map((p) => this.toResponse(p)),
      nextCursor: result.nextCursor,
      limit,
    };
  }

  @Get(':id')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<PublicProgramResponseDto> {
    const program = await this.programs.findPublishedById(id);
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
      tuitionFeeAmount: program.tuitionFeeAmount?.toString() ?? null,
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
