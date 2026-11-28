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
  CreateScholarshipDto,
  ListScholarshipsQueryDto,
  ScholarshipListResponseDto,
  ScholarshipResponseDto,
  UpdateScholarshipDto,
} from './dto/scholarship.dto.js';
import {
  ScholarshipService,
  type ScholarshipWithTranslations,
} from './scholarship.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organizations/:organizationId/scholarships')
@UseGuards(JwtAuthGuard)
export class OrganizationScholarshipController {
  constructor(
    private readonly scholarships: ScholarshipService,
    private readonly orgAuth: OrganizationAuthorizationService
  ) {}

  private toResponse(s: ScholarshipWithTranslations): ScholarshipResponseDto {
    return {
      id: s.id,
      organizationId: s.organizationId,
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
      createdByAccountId: s.createdByAccountId,
      publishedAt: s.publishedAt,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() dto: CreateScholarshipDto
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.scholarships.create(user.sub, dto, organizationId)
    );
  }

  @Get()
  async list(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Query() query: ListScholarshipsQueryDto
  ): Promise<ScholarshipListResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.scholarships.list({
      limit,
      offset,
      organizationId,
    });
    return { data: data.map((s) => this.toResponse(s)), total, limit, offset };
  }

  @Get(':id')
  async findById(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const row = await this.scholarships.findById(id, organizationId);
    if (!row) throw new NotFoundException('Scholarship not found.');
    return this.toResponse(row);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateScholarshipDto
  ) {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.scholarships.update(id, user.sub, dto, organizationId)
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
      await this.scholarships.publish(id, user.sub, organizationId)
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
      await this.scholarships.archive(id, user.sub, organizationId)
    );
  }
}
