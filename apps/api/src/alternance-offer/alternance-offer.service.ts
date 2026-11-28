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
  assertCanPublishOffer,
  AlternanceOfferDomainError,
  normalizeAlternanceOfferInput,
  normalizeAlternanceOfferPatch,
  type AlternanceOfferInput,
  type AlternanceOfferPatchInput,
} from './alternance-offer.domain.js';

const OFFER_INCLUDE = { translations: true } as const;
export type AlternanceOfferWithTranslations = Prisma.AlternanceOfferGetPayload<{
  include: typeof OFFER_INCLUDE;
}>;

@Injectable()
export class AlternanceOfferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  private async requireAlternanceOrg(
    tx: Prisma.TransactionClient | PrismaService,
    organizationId: string
  ) {
    const org = await tx.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, slug: true, status: true, organizationType: true },
    });
    if (!org) throw new NotFoundException('Organization not found.');
    if (org.organizationType !== 'ALTERNANCE_COMPANY') {
      throw new BadRequestException(
        'Alternance offers can only be created for organizations of type ALTERNANCE_COMPANY.'
      );
    }
    return org;
  }

  async create(
    organizationId: string,
    createdByAccountId: string,
    input: unknown
  ) {
    let normalized;
    try {
      normalized = normalizeAlternanceOfferInput(input as AlternanceOfferInput);
    } catch (e) {
      throw e instanceof AlternanceOfferDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.requireAlternanceOrg(tx, organizationId);
        const offer = await tx.alternanceOffer.create({
          data: {
            organizationId,
            createdByAccountId,
            status: 'DRAFT',
            publishedAt: null,
            title: normalized.title,
            slug: normalized.slug,
            description: normalized.description,
            contractType: normalized.contractType,
            startDate: normalized.startDate,
            endDate: normalized.endDate,
            location: normalized.location,
            skills: normalized.skills,
            defaultLocale: normalized.defaultLocale,
            translations: {
              create: normalized.translations.map((t) => ({
                locale: t.locale,
                title: t.title,
                description: t.description,
                location: t.location,
              })),
            },
          },
          include: OFFER_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, createdByAccountId);
        await this.audit.recordAlternanceOffer(tx, {
          offerId: offer.id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'create',
          fromStatus: null,
          toStatus: offer.status,
        });
        return offer;
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException(
          'Offer slug already exists for this organization.'
        );
      throw e;
    }
  }

  async listByOrganization(
    organizationId: string,
    options: { limit: number; offset: number }
  ) {
    const where = { organizationId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.alternanceOffer.findMany({
        where,
        include: OFFER_INCLUDE,
        orderBy: [{ updatedAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.alternanceOffer.count({ where }),
    ]);
    return { data, total };
  }

  async findById(organizationId: string, id: string) {
    return this.prisma.alternanceOffer.findFirst({
      where: { id, organizationId },
      include: OFFER_INCLUDE,
    });
  }

  async update(
    organizationId: string,
    id: string,
    actorAccountId: string,
    input: unknown
  ) {
    const before = await this.findById(organizationId, id);
    if (!before) throw new NotFoundException('Alternance offer not found.');
    let patch;
    try {
      patch = normalizeAlternanceOfferPatch(input as AlternanceOfferPatchInput);
    } catch (e) {
      throw e instanceof AlternanceOfferDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    if (Object.keys(patch).length === 0) return before;
    const { translations, ...scalar } = patch;
    const nextStart = patch.startDate ?? before.startDate;
    const nextEnd =
      patch.endDate !== undefined ? patch.endDate : before.endDate;
    if (nextEnd && nextEnd < nextStart)
      throw new BadRequestException('endDate must be on or after startDate.');
    const nextDefault = patch.defaultLocale ?? before.defaultLocale;
    const nextTitle = patch.title ?? before.title;
    const nextDescription = patch.description ?? before.description;
    const nextLocation =
      patch.location !== undefined ? patch.location : before.location;
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (translations) {
          for (const t of translations)
            await tx.alternanceOfferTranslation.upsert({
              where: { offerId_locale: { offerId: id, locale: t.locale } },
              create: { offerId: id, ...t },
              update: {
                title: t.title,
                description: t.description,
                location: t.location,
              },
            });
        }
        if (!translations?.some((t) => t.locale === nextDefault)) {
          await tx.alternanceOfferTranslation.upsert({
            where: { offerId_locale: { offerId: id, locale: nextDefault } },
            create: {
              offerId: id,
              locale: nextDefault,
              title: nextTitle,
              description: nextDescription,
              location: nextLocation,
            },
            update: {
              title: nextTitle,
              description: nextDescription,
              location: nextLocation,
            },
          });
        }
        const offer = await tx.alternanceOffer.update({
          where: { id },
          data: scalar,
          include: OFFER_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
        await this.audit.recordAlternanceOffer(tx, {
          offerId: id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'update',
          fromStatus: before.status,
          toStatus: offer.status,
        });
        return offer;
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      )
        throw new ConflictException(
          'Offer slug already exists for this organization.'
        );
      throw e;
    }
  }

  async publish(organizationId: string, id: string, actorAccountId: string) {
    const before = await this.findById(organizationId, id);
    if (!before) throw new NotFoundException('Alternance offer not found.');
    try {
      assertCanPublishOffer(before.status);
    } catch (e) {
      throw e instanceof AlternanceOfferDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    return this.prisma.$transaction(async (tx) => {
      await this.requireAlternanceOrg(tx, organizationId);
      const offer = await tx.alternanceOffer.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
        include: OFFER_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordAlternanceOffer(tx, {
        offerId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'publish',
        fromStatus: before.status,
        toStatus: offer.status,
      });
      return offer;
    });
  }

  async archive(organizationId: string, id: string, actorAccountId: string) {
    const before = await this.findById(organizationId, id);
    if (!before) throw new NotFoundException('Alternance offer not found.');
    return this.prisma.$transaction(async (tx) => {
      await this.requireAlternanceOrg(tx, organizationId);
      const offer = await tx.alternanceOffer.update({
        where: { id },
        data: { status: 'ARCHIVED' },
        include: OFFER_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordAlternanceOffer(tx, {
        offerId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'archive',
        fromStatus: before.status,
        toStatus: offer.status,
      });
      return offer;
    });
  }

  async listPublished(options: { limit: number; offset: number }) {
    const now = new Date();
    const where: Prisma.AlternanceOfferWhereInput = {
      status: 'PUBLISHED',
      OR: [{ endDate: null }, { endDate: { gte: now } }],
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.alternanceOffer.findMany({
        where,
        include: { ...OFFER_INCLUDE, organization: { select: { slug: true } } },
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.alternanceOffer.count({ where }),
    ]);
    return { data, total };
  }

  async findPublishedByOrganizationAndSlug(
    organizationSlug: string,
    slug: string
  ) {
    const now = new Date();
    return this.prisma.alternanceOffer.findFirst({
      where: {
        slug,
        status: 'PUBLISHED',
        organization: { slug: organizationSlug, status: 'PUBLISHED' },
        OR: [{ endDate: null }, { endDate: { gte: now } }],
      },
      include: { ...OFFER_INCLUDE, organization: { select: { slug: true } } },
    });
  }

  async findPublishedById(id: string) {
    const now = new Date();
    return this.prisma.alternanceOffer.findFirst({
      where: {
        id,
        status: 'PUBLISHED',
        organization: { status: 'PUBLISHED' },
        OR: [{ endDate: null }, { endDate: { gte: now } }],
      },
      include: { ...OFFER_INCLUDE, organization: { select: { slug: true } } },
    });
  }
}
