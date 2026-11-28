import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { OrganizationWithTranslations } from './organization.service.js';
import {
  ListPublicOrganizationsQueryDto,
  PublicOrganizationListResponseDto,
  PublicOrganizationResponseDto,
} from './dto/organization.dto.js';
import { OrganizationService } from './organization.service.js';

@Controller('public/organizations')
export class PublicOrganizationController {
  constructor(private readonly organizations: OrganizationService) {}

  @Get()
  async list(
    @Query() query: ListPublicOrganizationsQueryDto
  ): Promise<PublicOrganizationListResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const result = await this.organizations.listPublished({ limit, offset });
    return {
      data: result.data.map((organization) => this.toResponse(organization)),
      total: result.total,
      limit,
      offset,
    };
  }

  @Get('by-id/:id')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async findById(
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<PublicOrganizationResponseDto> {
    const organization = await this.organizations.findPublishedById(id);
    if (!organization) throw new NotFoundException('Organization not found.');
    return this.toResponse(organization);
  }

  @Get(':slug/logo')
  async logo(@Param('slug') slug: string, @Res() res: Response): Promise<void> {
    const access = await this.organizations.getPublishedLogoAccess(slug);
    res.redirect(302, access.url);
  }

  @Get(':slug')
  async findBySlug(
    @Param('slug') slug: string
  ): Promise<PublicOrganizationResponseDto> {
    const organization = await this.organizations.findPublishedBySlug(slug);
    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }
    return this.toResponse(organization);
  }

  private toResponse(
    organization: OrganizationWithTranslations
  ): PublicOrganizationResponseDto {
    return {
      id: organization.id,
      slug: organization.slug,
      name: organization.name,
      description: organization.description,
      contactEmail: organization.contactEmail,
      websiteUrl: organization.websiteUrl,
      location: organization.location,
      accreditations: organization.accreditations,
      organizationType: organization.organizationType,
      defaultLocale: organization.defaultLocale,
      translations: organization.translations.map((t) => ({
        locale: t.locale,
        name: t.name,
        description: t.description,
      })),
      status: organization.status,
      logoUrl: organization.logoUploadId
        ? `/public/organizations/${organization.slug}/logo`
        : null,
      publishedAt: organization.publishedAt,
    };
  }
}
