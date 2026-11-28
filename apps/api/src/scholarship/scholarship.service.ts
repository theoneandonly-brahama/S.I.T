import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertCanPublishScholarship,
  normalizeScholarshipInput,
  normalizeScholarshipPatch,
  ScholarshipDomainError,
  validateScholarshipExternalBoundary,
  type ScholarshipInput,
  type ScholarshipPatchInput,
} from './scholarship.domain.js';

const SCH_INCLUDE = { translations: true } as const;
export type ScholarshipWithTranslations = Prisma.ScholarshipGetPayload<{
  include: typeof SCH_INCLUDE;
}>;

@Injectable()
export class ScholarshipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async create(
    createdByAccountId: string,
    input: unknown,
    forcedOrganizationId?: string
  ) {
    let normalized;
    try {
      normalized = normalizeScholarshipInput(input as ScholarshipInput);
    } catch (e) {
      throw e instanceof ScholarshipDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    if (forcedOrganizationId)
      normalized = { ...normalized, organizationId: forcedOrganizationId };
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (normalized.organizationId) {
          const org = await tx.organization.findUnique({
            where: { id: normalized.organizationId },
            select: { id: true },
          });
          if (!org)
            throw new BadRequestException(
              'organizationId does not reference an existing organization.'
            );
        }
        const row = await tx.scholarship.create({
          data: {
            organizationId: normalized.organizationId,
            slug: normalized.slug,
            title: normalized.title,
            description: normalized.description,
            eligibilityCriteria: normalized.eligibilityCriteria,
            amount: normalized.amount,
            coverage: normalized.coverage,
            currency: normalized.currency,
            openingDate: normalized.openingDate,
            closingDate: normalized.closingDate,
            isExternal: normalized.isExternal,
            externalUrl: normalized.externalUrl,
            status: 'DRAFT',
            defaultLocale: normalized.defaultLocale,
            createdByAccountId,
            publishedAt: null,
            translations: {
              create: normalized.translations.map((t) => ({
                locale: t.locale,
                title: t.title,
                description: t.description,
                eligibilityCriteria: t.eligibilityCriteria,
                amount: t.amount,
                coverage: t.coverage,
              })),
            },
          },
          include: SCH_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, createdByAccountId);
        await this.audit.recordScholarship(tx, {
          scholarshipId: row.id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'create',
          fromStatus: null,
          toStatus: row.status,
        });
        return row;
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException('Scholarship slug already exists.');
      throw e;
    }
  }

  async list(options: {
    limit: number;
    offset: number;
    organizationId?: string;
  }) {
    const where: Prisma.ScholarshipWhereInput = options.organizationId
      ? { organizationId: options.organizationId }
      : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.scholarship.findMany({
        where,
        include: SCH_INCLUDE,
        orderBy: [{ updatedAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.scholarship.count({ where }),
    ]);
    return { data, total };
  }

  async findById(id: string, organizationId?: string) {
    const row = await this.prisma.scholarship.findUnique({
      where: { id },
      include: SCH_INCLUDE,
    });
    if (organizationId && row && row.organizationId !== organizationId)
      return null;
    return row;
  }

  private async requireById(id: string, organizationId?: string) {
    const row = await this.findById(id, organizationId);
    if (!row) throw new NotFoundException('Scholarship not found.');
    return row;
  }

  async update(
    id: string,
    actorAccountId: string,
    input: unknown,
    organizationId?: string
  ) {
    const before = await this.requireById(id, organizationId);
    let patch;
    try {
      patch = normalizeScholarshipPatch(input as ScholarshipPatchInput);
    } catch (e) {
      throw e instanceof ScholarshipDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    const nextExternal = patch.isExternal ?? before.isExternal;
    const nextUrl =
      patch.externalUrl !== undefined ? patch.externalUrl : before.externalUrl;
    try {
      validateScholarshipExternalBoundary(nextExternal, nextUrl);
    } catch (e) {
      throw e instanceof ScholarshipDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    const nextOpen =
      patch.openingDate !== undefined ? patch.openingDate : before.openingDate;
    const nextClose =
      patch.closingDate !== undefined ? patch.closingDate : before.closingDate;
    if (nextOpen && nextClose && nextClose < nextOpen)
      throw new BadRequestException(
        'closingDate must be on or after openingDate.'
      );
    if (Object.keys(patch).length === 0) return before;
    const { translations, ...scalar } = patch;
    const nextDefault = patch.defaultLocale ?? before.defaultLocale;
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (translations)
          for (const t of translations)
            await tx.scholarshipTranslation.upsert({
              where: {
                scholarshipId_locale: { scholarshipId: id, locale: t.locale },
              },
              create: { scholarshipId: id, ...t },
              update: {
                title: t.title,
                description: t.description,
                eligibilityCriteria: t.eligibilityCriteria,
                amount: t.amount,
                coverage: t.coverage,
              },
            });
        if (!translations?.some((t) => t.locale === nextDefault)) {
          await tx.scholarshipTranslation.upsert({
            where: {
              scholarshipId_locale: { scholarshipId: id, locale: nextDefault },
            },
            create: {
              scholarshipId: id,
              locale: nextDefault,
              title: patch.title ?? before.title,
              description: patch.description ?? before.description,
              eligibilityCriteria:
                patch.eligibilityCriteria ?? before.eligibilityCriteria,
              amount: patch.amount !== undefined ? patch.amount : before.amount,
              coverage:
                patch.coverage !== undefined ? patch.coverage : before.coverage,
            },
            update: {
              title: patch.title ?? before.title,
              description: patch.description ?? before.description,
              eligibilityCriteria:
                patch.eligibilityCriteria ?? before.eligibilityCriteria,
              amount: patch.amount !== undefined ? patch.amount : before.amount,
              coverage:
                patch.coverage !== undefined ? patch.coverage : before.coverage,
            },
          });
        }
        const row = await tx.scholarship.update({
          where: { id },
          data: scalar,
          include: SCH_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
        await this.audit.recordScholarship(tx, {
          scholarshipId: id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'update',
          fromStatus: before.status,
          toStatus: row.status,
        });
        return row;
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException('Scholarship slug already exists.');
      throw e;
    }
  }

  async publish(id: string, actorAccountId: string, organizationId?: string) {
    const before = await this.requireById(id, organizationId);
    try {
      assertCanPublishScholarship(before.status);
      validateScholarshipExternalBoundary(
        before.isExternal,
        before.externalUrl
      );
    } catch (e) {
      throw e instanceof ScholarshipDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.scholarship.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
        include: SCH_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordScholarship(tx, {
        scholarshipId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'publish',
        fromStatus: before.status,
        toStatus: row.status,
      });
      return row;
    });
  }

  async archive(id: string, actorAccountId: string, organizationId?: string) {
    const before = await this.requireById(id, organizationId);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.scholarship.update({
        where: { id },
        data: { status: 'ARCHIVED' },
        include: SCH_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordScholarship(tx, {
        scholarshipId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'archive',
        fromStatus: before.status,
        toStatus: row.status,
      });
      return row;
    });
  }

  async listPublished(options: { limit: number; offset: number }) {
    const now = new Date();
    const where: Prisma.ScholarshipWhereInput = {
      status: 'PUBLISHED',
      OR: [{ closingDate: null }, { closingDate: { gte: now } }],
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.scholarship.findMany({
        where,
        include: { ...SCH_INCLUDE, organization: { select: { slug: true } } },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.scholarship.count({ where }),
    ]);
    return { data, total };
  }

  async findPublishedBySlug(slug: string) {
    const now = new Date();
    return this.prisma.scholarship.findFirst({
      where: {
        slug,
        status: 'PUBLISHED',
        OR: [{ closingDate: null }, { closingDate: { gte: now } }],
      },
      include: { ...SCH_INCLUDE, organization: { select: { slug: true } } },
    });
  }

  async findPublishedById(id: string) {
    const now = new Date();
    return this.prisma.scholarship.findFirst({
      where: {
        id,
        status: 'PUBLISHED',
        OR: [{ closingDate: null }, { closingDate: { gte: now } }],
      },
      include: { ...SCH_INCLUDE, organization: { select: { slug: true } } },
    });
  }
}
