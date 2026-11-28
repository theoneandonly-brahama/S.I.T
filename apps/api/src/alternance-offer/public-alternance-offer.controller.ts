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
  ListAlternanceOffersQueryDto,
  PublicAlternanceOfferListResponseDto,
  PublicAlternanceOfferResponseDto,
} from './dto/alternance-offer.dto.js';
import { AlternanceOfferService } from './alternance-offer.service.js';

type PublicOffer = Prisma.AlternanceOfferGetPayload<{
  include: { translations: true; organization: { select: { slug: true } } };
}>;

@Controller('public')
export class PublicAlternanceOfferController {
  constructor(private readonly offers: AlternanceOfferService) {}

  @Get('offers')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async list(
    @Query() query: ListAlternanceOffersQueryDto
  ): Promise<PublicAlternanceOfferListResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.offers.listPublished({ limit, offset });
    return { data: data.map((o) => this.toResponse(o)), total, limit, offset };
  }

  @Get('offers/:id')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<PublicAlternanceOfferResponseDto> {
    const offer = await this.offers.findPublishedById(id);
    if (!offer) throw new NotFoundException('Alternance offer not found.');
    return this.toResponse(offer);
  }

  @Get('organizations/:organizationSlug/offers/:offerSlug')
  async findBySlug(
    @Param('organizationSlug') organizationSlug: string,
    @Param('offerSlug') offerSlug: string
  ): Promise<PublicAlternanceOfferResponseDto> {
    const offer = await this.offers.findPublishedByOrganizationAndSlug(
      organizationSlug,
      offerSlug
    );
    if (!offer) throw new NotFoundException('Alternance offer not found.');
    return this.toResponse(offer);
  }

  private toResponse(o: PublicOffer): PublicAlternanceOfferResponseDto {
    const now = Date.now();
    return {
      id: o.id,
      organizationId: o.organizationId,
      organizationSlug: o.organization.slug,
      slug: o.slug,
      title: o.title,
      description: o.description,
      contractType: o.contractType,
      startDate: o.startDate,
      endDate: o.endDate,
      location: o.location,
      skills: o.skills,
      status: o.status,
      defaultLocale: o.defaultLocale,
      translations: o.translations.map((t) => ({
        locale: t.locale,
        title: t.title,
        description: t.description,
        location: t.location,
      })),
      publishedAt: o.publishedAt,
      isOpen:
        o.status === 'PUBLISHED' && (!o.endDate || o.endDate.getTime() >= now),
    };
  }
}
