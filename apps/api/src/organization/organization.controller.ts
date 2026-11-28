import {
  Body,
  Controller,
  ForbiddenException,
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
import type { OrganizationWithTranslations } from './organization.service.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import {
  CreateOrganizationDto,
  ListOrganizationsQueryDto,
  OrganizationListResponseDto,
  OrganizationResponseDto,
  UpdateOrganizationDto,
} from './dto/organization.dto.js';
import { OrganizationAuthorizationService } from './organization-authorization.service.js';
import { OrganizationService } from './organization.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organizations')
@UseGuards(JwtAuthGuard)
export class OrganizationController {
  constructor(
    private readonly organizations: OrganizationService,
    private readonly orgAuth: OrganizationAuthorizationService
  ) {}

  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateOrganizationDto
  ): Promise<OrganizationResponseDto> {
    if (!this.orgAuth.isPlatformOverride(user.role)) {
      throw new ForbiddenException('Insufficient role.');
    }
    const organization = await this.organizations.create(user.sub, {
      ...dto,
      slug: dto.slug ?? dto.name,
    });
    return this.toResponse(organization);
  }

  @Get()
  async list(
    @CurrentUser() user: RequestUser,
    @Query() query: ListOrganizationsQueryDto
  ): Promise<OrganizationListResponseDto> {
    if (!this.orgAuth.isPlatformOverride(user.role)) {
      throw new ForbiddenException('Insufficient role.');
    }
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.organizations.list({ limit, offset });
    return {
      data: data.map((organization) => this.toResponse(organization)),
      total,
      limit,
      offset,
    };
  }

  @Get('by-slug/:slug')
  async findBySlug(
    @CurrentUser() user: RequestUser,
    @Param('slug') slug: string
  ): Promise<OrganizationResponseDto> {
    const organization = await this.organizations.findBySlug(slug);
    if (!organization) throw new NotFoundException('Organization not found.');
    await this.orgAuth.assertCan(organization.id, user, 'MANAGE_PROGRAMS');
    return this.toResponse(organization);
  }

  @Get(':id')
  async findById(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<OrganizationResponseDto> {
    await this.orgAuth.assertCan(id, user, 'MANAGE_PROGRAMS');
    const organization = await this.organizations.findById(id);
    if (!organization) throw new NotFoundException('Organization not found.');
    return this.toResponse(organization);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOrganizationDto
  ): Promise<OrganizationResponseDto> {
    await this.orgAuth.assertCan(id, user, 'MANAGE_ORG');
    return this.toResponse(
      await this.organizations.update(
        id,
        { sub: user.sub, role: user.role },
        dto
      )
    );
  }

  @Post(':id/publish')
  async publish(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<OrganizationResponseDto> {
    await this.orgAuth.assertCan(id, user, 'MANAGE_ORG');
    return this.toResponse(await this.organizations.publish(id, user.sub));
  }

  @Post(':id/archive')
  async archive(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<OrganizationResponseDto> {
    await this.orgAuth.assertCan(id, user, 'MANAGE_ORG');
    return this.toResponse(await this.organizations.archive(id, user.sub));
  }

  private toResponse(
    organization: OrganizationWithTranslations
  ): OrganizationResponseDto {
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
      logoUploadId: organization.logoUploadId,
      createdByAccountId: organization.createdByAccountId,
      publishedAt: organization.publishedAt,
      createdAt: organization.createdAt,
      updatedAt: organization.updatedAt,
    };
  }
}
