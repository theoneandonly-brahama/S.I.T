import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import {
  Prisma,
  type Organization,
  type OrganizationTranslation,
  type Role,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  OBJECT_STORAGE,
  type ObjectStoragePort,
} from '../storage/storage-contract.js';
import { UploadService } from '../upload/upload.service.js';
import {
  assertCanPublish,
  normalizeOrganizationInput,
  normalizeOrganizationPatch,
  normalizeSlug,
  type NormalizedOrganizationInput,
  OrganizationDomainError,
  type OrganizationPatchInput,
  type OrganizationTranslationInput,
  type OrganizationLocale,
} from './organization.domain.js';

export interface CreateOrganizationRecord {
  name: string;
  slug: string;
  description?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  location?: string | null;
  accreditations?: string[];
  logoUploadId?: string | null;
  defaultLocale?: OrganizationLocale;
  translations?: OrganizationTranslationInput[];
}

export type OrganizationWithTranslations = Organization & {
  translations: OrganizationTranslation[];
};
const ORGANIZATION_INCLUDE = { translations: true } as const;

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadService,
    private readonly audit: AuditService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort
  ) {}

  async create(
    createdByAccountId: string,
    input: CreateOrganizationRecord
  ): Promise<OrganizationWithTranslations> {
    let normalized: NormalizedOrganizationInput;
    try {
      normalized = normalizeOrganizationInput({
        ...input,
        status: 'DRAFT',
      });
    } catch (error) {
      if (error instanceof OrganizationDomainError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    const logoUploadId = await this.resolveLogoUploadId(
      createdByAccountId,
      input.logoUploadId
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: {
            name: normalized.name,
            slug: normalized.slug,
            description: normalized.description,
            contactEmail: normalized.contactEmail,
            websiteUrl: normalized.websiteUrl,
            location: normalized.location,
            accreditations: normalized.accreditations,
            organizationType: normalized.organizationType,
            defaultLocale: normalized.defaultLocale,
            status: normalized.status,
            logoUploadId,
            createdByAccountId,
            publishedAt: null,
            translations: {
              create: normalized.translations.map((t) => ({
                locale: t.locale,
                name: t.name,
                description: t.description,
              })),
            },
          },
          include: ORGANIZATION_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, createdByAccountId);
        await this.audit.recordOrganization(tx, {
          organizationId: organization.id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'create',
          fromStatus: null,
          toStatus: organization.status,
        });
        return organization;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Organization slug or logo is already in use.'
        );
      }
      throw error;
    }
  }

  async findById(id: string): Promise<OrganizationWithTranslations | null> {
    return this.prisma.organization.findUnique({
      where: { id },
      include: ORGANIZATION_INCLUDE,
    });
  }

  async findBySlug(slug: string): Promise<OrganizationWithTranslations | null> {
    return this.prisma.organization.findUnique({
      where: { slug: normalizeSlug(slug) },
      include: ORGANIZATION_INCLUDE,
    });
  }

  async findPublishedBySlug(
    slug: string
  ): Promise<OrganizationWithTranslations | null> {
    return this.prisma.organization.findFirst({
      where: { slug: normalizeSlug(slug), status: 'PUBLISHED' },
      include: ORGANIZATION_INCLUDE,
    });
  }

  async findPublishedById(
    id: string
  ): Promise<OrganizationWithTranslations | null> {
    return this.prisma.organization.findFirst({
      where: { id, status: 'PUBLISHED' },
      include: ORGANIZATION_INCLUDE,
    });
  }

  async listPublished(options: {
    limit: number;
    offset: number;
  }): Promise<{ data: OrganizationWithTranslations[]; total: number }> {
    const where = { status: 'PUBLISHED' as const };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.organization.findMany({
        where,
        include: ORGANIZATION_INCLUDE,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.organization.count({ where }),
    ]);
    return { data, total };
  }

  async list(options: {
    limit: number;
    offset: number;
  }): Promise<{ data: OrganizationWithTranslations[]; total: number }> {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.organization.findMany({
        include: ORGANIZATION_INCLUDE,
        orderBy: [{ createdAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.organization.count(),
    ]);
    return { data, total };
  }

  async getPublishedLogoAccess(
    slug: string
  ): Promise<{ url: string; expiresAt: Date }> {
    const organization = await this.prisma.organization.findFirst({
      where: { slug: normalizeSlug(slug), status: 'PUBLISHED' },
      select: { logoUploadId: true },
    });
    if (!organization || !organization.logoUploadId) {
      throw new NotFoundException('Organization logo not found.');
    }
    const upload = await this.prisma.upload.findUnique({
      where: { id: organization.logoUploadId },
      select: { storageKey: true, mimeType: true, originalName: true },
    });
    if (!upload) throw new NotFoundException('Organization logo not found.');

    return this.storage.presignGet(
      upload.storageKey,
      {
        contentType: upload.mimeType,
        contentDisposition: `inline; filename="${upload.originalName.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 120) || 'logo'}"`,
      },
      15 * 60
    );
  }

  async update(
    id: string,
    actor: { sub: string; role: Role },
    input: OrganizationPatchInput
  ): Promise<OrganizationWithTranslations> {
    const before = await this.requireById(id);

    let patch;
    try {
      patch = normalizeOrganizationPatch(input);
    } catch (error) {
      if (error instanceof OrganizationDomainError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    if (
      patch.organizationType !== undefined &&
      patch.organizationType !== before.organizationType
    ) {
      const isPlatform =
        actor.role === 'SUPER_ADMINISTRATOR' || actor.role === 'PLATFORM_STAFF';
      if (!isPlatform) {
        throw new ForbiddenException(
          'Only platform administrators can change organizationType.'
        );
      }
    }

    if (patch.logoUploadId !== undefined) {
      patch.logoUploadId = await this.resolveLogoUploadId(
        actor.sub,
        patch.logoUploadId
      );
    }

    if (Object.keys(patch).length === 0) {
      return before;
    }

    const { translations, ...scalarPatch } = patch;
    const nextDefaultLocale = patch.defaultLocale ?? before.defaultLocale;
    const nextName = patch.name ?? before.name;
    const nextDescription =
      patch.description !== undefined ? patch.description : before.description;

    try {
      return await this.prisma.$transaction(async (tx) => {
        if (translations) {
          for (const t of translations) {
            await tx.organizationTranslation.upsert({
              where: {
                organizationId_locale: { organizationId: id, locale: t.locale },
              },
              create: { organizationId: id, ...t },
              update: { name: t.name, description: t.description },
            });
          }
        }
        // Keep default-locale translation in sync if not explicitly provided.
        if (!translations?.some((t) => t.locale === nextDefaultLocale)) {
          await tx.organizationTranslation.upsert({
            where: {
              organizationId_locale: {
                organizationId: id,
                locale: nextDefaultLocale,
              },
            },
            create: {
              organizationId: id,
              locale: nextDefaultLocale,
              name: nextName,
              description: nextDescription,
            },
            update: { name: nextName, description: nextDescription },
          });
        }

        const organization = await tx.organization.update({
          where: { id },
          data: scalarPatch,
          include: ORGANIZATION_INCLUDE,
        });
        const actorRef = await this.audit.actorRefFor(tx, actor.sub);
        await this.audit.recordOrganization(tx, {
          organizationId: organization.id,
          actorRef,
          actorKind: 'REVIEWER',
          transition: 'update',
          fromStatus: before.status,
          toStatus: organization.status,
        });
        return organization;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Organization slug or logo is already in use.'
        );
      }
      throw error;
    }
  }

  async publish(
    id: string,
    actorAccountId: string
  ): Promise<OrganizationWithTranslations> {
    const organization = await this.requireById(id);
    try {
      assertCanPublish(organization.status);
    } catch (error) {
      if (error instanceof OrganizationDomainError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.organization.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: new Date() },
        include: ORGANIZATION_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordOrganization(tx, {
        organizationId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'publish',
        fromStatus: organization.status,
        toStatus: updated.status,
      });
      return updated;
    });
  }

  async archive(
    id: string,
    actorAccountId: string
  ): Promise<OrganizationWithTranslations> {
    const organization = await this.requireById(id);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.organization.update({
        where: { id },
        data: { status: 'ARCHIVED' },
        include: ORGANIZATION_INCLUDE,
      });
      const actorRef = await this.audit.actorRefFor(tx, actorAccountId);
      await this.audit.recordOrganization(tx, {
        organizationId: id,
        actorRef,
        actorKind: 'REVIEWER',
        transition: 'archive',
        fromStatus: organization.status,
        toStatus: updated.status,
      });
      return updated;
    });
  }

  private async requireById(id: string): Promise<OrganizationWithTranslations> {
    const organization = await this.findById(id);
    if (!organization) {
      throw new NotFoundException('Organization not found.');
    }
    return organization;
  }

  private async resolveLogoUploadId(
    accountId: string,
    logoUploadId: string | null | undefined
  ): Promise<string | null> {
    if (logoUploadId === undefined || logoUploadId === null) return null;
    const trimmed = logoUploadId.trim();
    if (trimmed.length === 0) return null;

    const [owned] = await this.uploads.findOwnedByIds(accountId, [trimmed]);
    if (!owned) {
      throw new BadRequestException(
        'logoUploadId must reference an owned upload.'
      );
    }
    if (owned.purpose !== 'ORGANIZATION_LOGO') {
      throw new BadRequestException(
        'logoUploadId must reference an ORGANIZATION_LOGO upload.'
      );
    }
    return owned.id;
  }
}
