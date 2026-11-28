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
import { Role, type Program, type ProgramTranslation } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { OrganizationAuthorizationService } from '../organization/organization-authorization.service.js';
import {
  CreateProgramDto,
  ListProgramsQueryDto,
  ProgramListResponseDto,
  ProgramPublicationReadinessResponseDto,
  ProgramResponseDto,
  UpdateProgramDto,
} from './dto/program.dto.js';
import { ProgramService } from './program.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('organizations/:organizationId/programs')
@UseGuards(JwtAuthGuard)
export class ProgramController {
  constructor(
    private readonly programs: ProgramService,
    private readonly orgAuth: OrganizationAuthorizationService
  ) {}

  @Post()
  async create(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Body() dto: CreateProgramDto
  ): Promise<ProgramResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const program = await this.programs.create(organizationId, user.sub, dto);
    return this.toResponse(program);
  }

  @Get()
  async list(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Query() query: ListProgramsQueryDto
  ): Promise<ProgramListResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.programs.listByOrganization(
      organizationId,
      { limit, offset }
    );
    return {
      data: data.map((p) => this.toResponse(p)),
      total,
      limit,
      offset,
    };
  }

  @Get(':id')
  async findById(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<ProgramResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    const program = await this.programs.findById(organizationId, id);
    if (!program) throw new NotFoundException('Program not found.');
    return this.toResponse(program);
  }

  @Get(':id/publication-readiness')
  async publicationReadiness(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<ProgramPublicationReadinessResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.programs.publicationReadiness(organizationId, id);
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateProgramDto
  ): Promise<ProgramResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.programs.update(organizationId, id, user.sub, dto)
    );
  }

  @Post(':id/publish')
  async publish(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<ProgramResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.programs.publish(organizationId, id, user.sub)
    );
  }

  @Post(':id/archive')
  async archive(
    @CurrentUser() user: RequestUser,
    @Param('organizationId', new ParseUUIDPipe()) organizationId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<ProgramResponseDto> {
    await this.orgAuth.assertCan(organizationId, user, 'MANAGE_PROGRAMS');
    return this.toResponse(
      await this.programs.archive(organizationId, id, user.sub)
    );
  }

  private toResponse(
    program: Program & { translations: ProgramTranslation[] }
  ): ProgramResponseDto {
    return {
      id: program.id,
      organizationId: program.organizationId,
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
      createdByAccountId: program.createdByAccountId,
      publishedAt: program.publishedAt,
      createdAt: program.createdAt,
      updatedAt: program.updatedAt,
    };
  }
}
