import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Program, type ProgramTranslation } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertProgramPublishReady,
  getProgramPublishReadiness,
  normalizeProgramInput,
  normalizeProgramPatch,
  normalizeSlug,
  type NormalizedProgramInput,
  type ProgramPublishReadiness,
  ProgramDomainError,
} from './program.domain.js';

export type ProgramWithTranslations = Program & {
  translations: ProgramTranslation[];
};

const PROGRAM_INCLUDE = {
  translations: { orderBy: { locale: 'asc' as const } },
} as const;

@Injectable()
export class ProgramService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async create(
    organizationId: string,
    createdByAccountId: string,
    input: unknown
  ): Promise<ProgramWithTranslations> {
    await this.requireOrganization(organizationId);
    const normalized = this.normalizeCreate(input);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const program = await tx.program.create({
          data: {
            organizationId,
            createdByAccountId,
            title: normalized.title,
            slug: normalized.slug,
            description: normalized.description,
            field: normalized.field,
            level: normalized.level,
            degree: normalized.degree,
            eligibilityCriteria: normalized.eligibilityCriteria,
            teachingLanguage: normalized.teachingLanguage,
            defaultLocale: normalized.defaultLocale,
            tuitionFeeAmount:
              normalized.tuitionFeeAmount === null
                ? null
                : new Prisma.Decimal(normalized.tuitionFeeAmount),
            tuitionFeeCurrency: normalized.tuitionFeeCurrency,
            applicationDeadline: normalized.applicationDeadline,
            status: 'DRAFT',
            publishedAt: null,
            translations: {
              create: normalized.translations.map((t) => ({ ...t })),
            },
          },
          include: PROGRAM_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, createdByAccountId);
        await this.audit.recordProgram(tx, {
          programId: program.id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'create',
          fromStatus: null,
          toStatus: program.status,
        });
        return program;
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async findById(
    organizationId: string,
    id: string
  ): Promise<ProgramWithTranslations | null> {
    return this.prisma.program.findFirst({
      where: { id, organizationId },
      include: PROGRAM_INCLUDE,
    });
  }

  async listByOrganization(
    organizationId: string,
    options: { limit: number; offset: number }
  ): Promise<{ data: ProgramWithTranslations[]; total: number }> {
    const where = { organizationId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.program.findMany({
        where,
        include: PROGRAM_INCLUDE,
        orderBy: [{ createdAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.program.count({ where }),
    ]);
    return { data, total };
  }

  async publicationReadiness(
    organizationId: string,
    id: string
  ): Promise<ProgramPublishReadiness> {
    const program = await this.requireById(organizationId, id);
    return getProgramPublishReadiness(program);
  }

  async update(
    organizationId: string,
    id: string,
    actorAccountId: string,
    input: unknown
  ): Promise<ProgramWithTranslations> {
    const before = await this.requireById(organizationId, id);
    const normalized = this.normalizePatch(input, before);

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (normalized.translations) {
          for (const t of normalized.translations) {
            await tx.programTranslation.upsert({
              where: { programId_locale: { programId: id, locale: t.locale } },
              create: { programId: id, ...t },
              update: { ...t },
            });
          }
        }
        const updated = await tx.program.update({
          where: { id },
          data: {
            ...(normalized.title !== undefined
              ? { title: normalized.title }
              : {}),
            ...(normalized.slug !== undefined ? { slug: normalized.slug } : {}),
            ...(normalized.description !== undefined
              ? { description: normalized.description }
              : {}),
            ...(normalized.field !== undefined
              ? { field: normalized.field }
              : {}),
            ...(normalized.level !== undefined
              ? { level: normalized.level }
              : {}),
            ...(normalized.degree !== undefined
              ? { degree: normalized.degree }
              : {}),
            ...(normalized.eligibilityCriteria !== undefined
              ? { eligibilityCriteria: normalized.eligibilityCriteria }
              : {}),
            ...(normalized.teachingLanguage !== undefined
              ? { teachingLanguage: normalized.teachingLanguage }
              : {}),
            ...(normalized.defaultLocale !== undefined
              ? { defaultLocale: normalized.defaultLocale }
              : {}),
            ...(normalized.tuitionFeeAmount !== undefined
              ? {
                  tuitionFeeAmount:
                    normalized.tuitionFeeAmount === null
                      ? null
                      : new Prisma.Decimal(normalized.tuitionFeeAmount),
                }
              : {}),
            ...(normalized.tuitionFeeCurrency !== undefined
              ? { tuitionFeeCurrency: normalized.tuitionFeeCurrency }
              : {}),
            ...(normalized.applicationDeadline !== undefined
              ? { applicationDeadline: normalized.applicationDeadline }
              : {}),
          },
          include: PROGRAM_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
        await this.audit.recordProgram(tx, {
          programId: id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'update',
          fromStatus: before.status,
          toStatus: updated.status,
        });
        return updated;
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  async publish(
    organizationId: string,
    id: string,
    actorAccountId: string
  ): Promise<ProgramWithTranslations> {
    const before = await this.requireById(organizationId, id);
    try {
      assertProgramPublishReady(before);
    } catch (error) {
      throw this.mapDomainError(error);
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.program.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
        include: PROGRAM_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordProgram(tx, {
        programId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'publish',
        fromStatus: before.status,
        toStatus: updated.status,
      });
      return updated;
    });
  }

  async archive(
    organizationId: string,
    id: string,
    actorAccountId: string
  ): Promise<ProgramWithTranslations> {
    const before = await this.requireById(organizationId, id);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.program.update({
        where: { id },
        data: { status: 'ARCHIVED' },
        include: PROGRAM_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordProgram(tx, {
        programId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'archive',
        fromStatus: before.status,
        toStatus: updated.status,
      });
      return updated;
    });
  }

  async listPublishedByOrganizationSlug(
    organizationSlug: string,
    options: {
      limit: number;
      offset: number;
      field?: string;
      level?: string;
      degree?: string;
    }
  ): Promise<{
    data: Array<ProgramWithTranslations & { organization: { slug: string } }>;
    total: number;
  }> {
    const org = await this.prisma.organization.findFirst({
      where: { slug: normalizeSlug(organizationSlug), status: 'PUBLISHED' },
      select: { id: true, slug: true },
    });
    if (!org) throw new NotFoundException('Organization not found.');

    const field = options.field?.trim();
    const level = options.level?.trim();
    const degree = options.degree?.trim();
    const where: Prisma.ProgramWhereInput = {
      organizationId: org.id,
      status: 'PUBLISHED',
      ...(field ? { field } : {}),
      ...(level ? { level } : {}),
      ...(degree ? { degree } : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.program.findMany({
        where,
        include: {
          ...PROGRAM_INCLUDE,
          organization: { select: { slug: true } },
        },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.program.count({ where }),
    ]);
    return { data, total };
  }

  async findPublishedByOrganizationAndProgramSlug(
    organizationSlug: string,
    programSlug: string
  ): Promise<
    (ProgramWithTranslations & { organization: { slug: string } }) | null
  > {
    return this.prisma.program.findFirst({
      where: {
        slug: normalizeSlug(programSlug),
        status: 'PUBLISHED',
        organization: {
          slug: normalizeSlug(organizationSlug),
          status: 'PUBLISHED',
        },
      },
      include: { ...PROGRAM_INCLUDE, organization: { select: { slug: true } } },
    });
  }

  async findPublishedById(
    id: string
  ): Promise<
    (ProgramWithTranslations & { organization: { slug: string } }) | null
  > {
    return this.prisma.program.findFirst({
      where: { id, status: 'PUBLISHED', organization: { status: 'PUBLISHED' } },
      include: { ...PROGRAM_INCLUDE, organization: { select: { slug: true } } },
    });
  }

  async searchPublished(input: {
    q?: string;
    field?: string;
    level?: string;
    degree?: string;
    city?: string;
    language?: string;
    minPrice?: string;
    maxPrice?: string;
    deadlineBefore?: string;
    deadlineAfter?: string;
    limit: number;
    cursor?: string;
  }): Promise<{
    data: (ProgramWithTranslations & { organization: { slug: string } })[];
    nextCursor: string | null;
  }> {
    const limit = Math.min(Math.max(input.limit, 1), 50);
    const where: Prisma.ProgramWhereInput = {
      status: 'PUBLISHED',
      organization: { status: 'PUBLISHED' },
    };
    const and: Prisma.ProgramWhereInput[] = [];
    if (input.q?.trim()) {
      const q = input.q.trim();
      and.push({
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { field: { contains: q, mode: 'insensitive' } },
          { level: { contains: q, mode: 'insensitive' } },
          { degree: { contains: q, mode: 'insensitive' } },
          { organization: { name: { contains: q, mode: 'insensitive' } } },
          {
            translations: {
              some: {
                OR: [
                  { title: { contains: q, mode: 'insensitive' } },
                  { description: { contains: q, mode: 'insensitive' } },
                  { field: { contains: q, mode: 'insensitive' } },
                  { level: { contains: q, mode: 'insensitive' } },
                  { degree: { contains: q, mode: 'insensitive' } },
                ],
              },
            },
          },
        ],
      });
    }
    if (input.field?.trim())
      and.push({ field: { equals: input.field.trim(), mode: 'insensitive' } });
    if (input.level?.trim())
      and.push({ level: { equals: input.level.trim(), mode: 'insensitive' } });
    if (input.degree?.trim())
      and.push({
        degree: { equals: input.degree.trim(), mode: 'insensitive' },
      });
    if (input.city?.trim())
      and.push({
        organization: {
          status: 'PUBLISHED',
          location: { contains: input.city.trim(), mode: 'insensitive' },
        },
      });
    if (input.language?.trim())
      and.push({
        teachingLanguage: {
          equals: input.language.trim(),
          mode: 'insensitive',
        },
      });
    if (input.minPrice?.trim())
      and.push({
        tuitionFeeAmount: { gte: new Prisma.Decimal(input.minPrice.trim()) },
      });
    if (input.maxPrice?.trim())
      and.push({
        tuitionFeeAmount: { lte: new Prisma.Decimal(input.maxPrice.trim()) },
      });
    if (input.deadlineBefore?.trim())
      and.push({
        applicationDeadline: { lte: new Date(input.deadlineBefore.trim()) },
      });
    if (input.deadlineAfter?.trim())
      and.push({
        applicationDeadline: { gte: new Date(input.deadlineAfter.trim()) },
      });
    if (input.cursor) {
      const decoded = this.decodeProgramCursor(input.cursor);
      and.push({
        OR: [
          { publishedAt: { lt: decoded.publishedAt } },
          { publishedAt: decoded.publishedAt, id: { lt: decoded.id } },
        ],
      });
    }
    if (and.length) where.AND = and;

    const rows = await this.prisma.program.findMany({
      where,
      include: { ...PROGRAM_INCLUDE, organization: { select: { slug: true } } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    const last = data[data.length - 1];
    const nextCursor =
      hasMore && last?.publishedAt
        ? this.encodeProgramCursor({
            publishedAt: last.publishedAt,
            id: last.id,
          })
        : null;
    return { data, nextCursor };
  }

  private encodeProgramCursor(c: { publishedAt: Date; id: string }): string {
    return Buffer.from(
      JSON.stringify({ p: c.publishedAt.toISOString(), i: c.id })
    ).toString('base64url');
  }
  private decodeProgramCursor(cursor: string): {
    publishedAt: Date;
    id: string;
  } {
    try {
      const parsed = JSON.parse(
        Buffer.from(cursor, 'base64url').toString('utf8')
      ) as { p?: string; i?: string };
      if (!parsed.p || !parsed.i) throw new Error('bad cursor');
      const publishedAt = new Date(parsed.p);
      if (Number.isNaN(publishedAt.getTime())) throw new Error('bad cursor');
      return { publishedAt, id: parsed.i };
    } catch {
      throw new BadRequestException('Invalid cursor.');
    }
  }

  private async requireById(
    organizationId: string,
    id: string
  ): Promise<ProgramWithTranslations> {
    const program = await this.findById(organizationId, id);
    if (!program) throw new NotFoundException('Program not found.');
    return program;
  }

  private async requireOrganization(organizationId: string): Promise<void> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Organization not found.');
  }

  private normalizeCreate(input: unknown): NormalizedProgramInput {
    try {
      return normalizeProgramInput(input as never);
    } catch (error) {
      throw this.mapDomainError(error);
    }
  }

  private normalizePatch(input: unknown, current: ProgramWithTranslations) {
    try {
      return normalizeProgramPatch(input as never, current);
    } catch (error) {
      throw this.mapDomainError(error);
    }
  }

  private mapDomainError(error: unknown): never {
    if (error instanceof ProgramDomainError)
      throw new BadRequestException(error.message);
    throw error;
  }

  private rethrowUnique(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'Program slug is already in use for this organization.'
      );
    }
    throw error;
  }
}
