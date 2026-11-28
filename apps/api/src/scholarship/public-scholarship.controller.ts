import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Prisma } from '@prisma/client';
import {
  ListScholarshipsQueryDto,
  PublicScholarshipListResponseDto,
  PublicScholarshipResponseDto,
} from './dto/scholarship.dto.js';
import { ScholarshipService } from './scholarship.service.js';

type PublicScholarship = Prisma.ScholarshipGetPayload<{
  include: { translations: true; organization: { select: { slug: true } } };
}>;

@Controller('public/scholarships')
export class PublicScholarshipController {
  constructor(private readonly scholarships: ScholarshipService) {}

  @Get()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async list(
    @Query() query: ListScholarshipsQueryDto
  ): Promise<PublicScholarshipListResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.scholarships.listPublished({
      limit,
      offset,
    });
    return { data: data.map((s) => this.toResponse(s)), total, limit, offset };
  }

  @Get('by-id/:id')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<PublicScholarshipResponseDto> {
    const row = await this.scholarships.findPublishedById(id);
    if (!row) throw new NotFoundException('Scholarship not found.');
    return this.toResponse(row);
  }

  @Get(':slug')
  async findBySlug(
    @Param('slug') slug: string
  ): Promise<PublicScholarshipResponseDto> {
    const row = await this.scholarships.findPublishedBySlug(slug);
    if (!row) throw new NotFoundException('Scholarship not found.');
    return this.toResponse(row);
  }

  private toResponse(s: PublicScholarship): PublicScholarshipResponseDto {
    const now = Date.now();
    return {
      id: s.id,
      organizationId: s.organizationId,
      organizationSlug: s.organization?.slug ?? null,
      slug: s.slug,
      title: s.title,
      description: s.description,
      eligibilityCriteria: s.eligibilityCriteria,
      amount: s.amount,
      coverage: s.coverage,
      currency: s.currency,
      openingDate: s.openingDate,
      closingDate: s.closingDate,
      isExternal: s.isExternal,
      externalUrl: s.externalUrl,
      status: s.status,
      defaultLocale: s.defaultLocale,
      translations: s.translations.map((t) => ({
        locale: t.locale,
        title: t.title,
        description: t.description,
        eligibilityCriteria: t.eligibilityCriteria,
        amount: t.amount,
        coverage: t.coverage,
      })),
      publishedAt: s.publishedAt,
      isOpen:
        s.status === 'PUBLISHED' &&
        (!s.closingDate || s.closingDate.getTime() >= now),
    };
  }
}
