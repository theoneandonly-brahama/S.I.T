import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { OrganizationAuthorizationService } from '../organization/organization-authorization.service.js';
import {
  AlternanceOfferListResponseDto,
  AlternanceOfferResponseDto,
  CreateAlternanceOfferDto,
  ListAlternanceOffersQueryDto,
  UpdateAlternanceOfferDto,
} from './dto/alternance-offer.dto.js';
import {
  AlternanceOfferService,
  type AlternanceOfferWithTranslations,
} from './alternance-offer.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organizations/:organizationId/alternance-offers')
@UseGuards(JwtAuthGuard)
export class AlternanceOfferController {
  constructor(
    private readonly offers: AlternanceOfferService,
    private readonly orgAuth: OrganizationAuthorizationService
  ) {}

  private toResponse(
    o: AlternanceOfferWithTranslations
  ): AlternanceOfferResponseDto {
    return {
      id: o.id,
      organizationId: o.organizationId,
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
      createdByAccountId: o.createdByAccountId,
      publishedAt: o.publishedAt,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    };
  }

  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() dto: CreateAlternanceOfferDto
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.offers.create(organizationId, user.sub, dto)
    );
  }

  @Get()
  async list(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Query() query: ListAlternanceOffersQueryDto
  ): Promise<AlternanceOfferListResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.offers.listByOrganization(
      organizationId,
      { limit, offset }
    );
    return { data: data.map((o) => this.toResponse(o)), total, limit, offset };
  }

  @Get(':id')
  async findById(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const offer = await this.offers.findById(organizationId, id);
    if (!offer) throw new NotFoundException('Alternance offer not found.');
    return this.toResponse(offer);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAlternanceOfferDto
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.offers.update(organizationId, id, user.sub, dto)
    );
  }

  @Post(':id/publish')
  async publish(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.offers.publish(organizationId, id, user.sub)
    );
  }

  @Post(':id/archive')
  async archive(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.offers.archive(organizationId, id, user.sub)
    );
  }
}
