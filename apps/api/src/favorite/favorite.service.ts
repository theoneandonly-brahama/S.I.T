import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type FavoriteTargetType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  FavoriteDomainError,
  normalizeFavoriteTarget,
} from './favorite.domain.js';

@Injectable()
export class FavoriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertTargetVisible(
    tx: Prisma.TransactionClient | PrismaService,
    targetType: FavoriteTargetType,
    targetId: string
  ) {
    let visible = false;
    if (targetType === 'PROGRAM') {
      const row = await tx.program.findUnique({
        where: { id: targetId },
        select: { status: true, organization: { select: { status: true } } },
      });
      visible =
        row?.status === 'PUBLISHED' && row.organization.status === 'PUBLISHED';
    } else if (targetType === 'ORGANIZATION') {
      const row = await tx.organization.findUnique({
        where: { id: targetId },
        select: { status: true },
      });
      visible = row?.status === 'PUBLISHED';
    } else if (targetType === 'ALTERNANCE_OFFER') {
      const row = await tx.alternanceOffer.findUnique({
        where: { id: targetId },
        select: { status: true },
      });
      visible = row?.status === 'PUBLISHED';
    } else if (targetType === 'SCHOLARSHIP') {
      const row = await tx.scholarship.findUnique({
        where: { id: targetId },
        select: { status: true },
      });
      visible = row?.status === 'PUBLISHED';
    }
    if (!visible) throw new NotFoundException('Favorite target not found.');
  }

  async add(accountId: string, input: unknown) {
    const raw = input as { targetType?: unknown; targetId?: unknown };
    let target;
    try {
      target = normalizeFavoriteTarget(raw.targetType, raw.targetId);
    } catch (e) {
      throw e instanceof FavoriteDomainError
        ? new BadRequestException(e.message)
        : e;
    }
    return this.prisma.$transaction(async (tx) => {
      await this.assertTargetVisible(tx, target.targetType, target.targetId);
      const existing = await tx.favorite.findUnique({
        where: {
          accountId_targetType_targetId: {
            accountId,
            targetType: target.targetType,
            targetId: target.targetId,
          },
        },
      });
      if (existing) {
        if (existing.deletedAt)
          return tx.favorite.update({
            where: { id: existing.id },
            data: { deletedAt: null },
          });
        return existing;
      }
      return tx.favorite.create({
        data: {
          accountId,
          targetType: target.targetType,
          targetId: target.targetId,
        },
      });
    });
  }

  async remove(accountId: string, id: string) {
    const row = await this.prisma.favorite.findFirst({
      where: { id, accountId },
    });
    if (!row) throw new NotFoundException('Favorite not found.');
    if (row.deletedAt) return row;
    return this.prisma.favorite.update({
      where: { id: row.id },
      data: { deletedAt: new Date() },
    });
  }

  async list(accountId: string, options: { limit: number; offset: number }) {
    const where = { accountId, deletedAt: null };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.favorite.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }],
        take: options.limit,
        skip: options.offset,
      }),
      this.prisma.favorite.count({ where }),
    ]);
    return { data, total };
  }

  async delta(accountId: string, since: string | undefined, limit = 100) {
    const sinceDate = since ? new Date(since) : new Date(0);
    if (Number.isNaN(sinceDate.getTime()))
      throw new BadRequestException('since must be a valid date.');
    const data = await this.prisma.favorite.findMany({
      where: { accountId, updatedAt: { gte: sinceDate } },
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
    const nextSince = data.length
      ? data[data.length - 1].updatedAt.toISOString()
      : sinceDate.toISOString();
    return { data, nextSince };
  }

  async resolve(accountId: string, ids: string[]) {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean))).slice(0, 100);
    if (uniqueIds.length === 0) return { data: [] };
    const rows = await this.prisma.favorite.findMany({
      where: { id: { in: uniqueIds }, accountId, deletedAt: null },
    });
    const data = await Promise.all(
      rows.map(async (f) => {
        const resolved = await this.resolveTarget(f.targetType, f.targetId);
        return {
          favoriteId: f.id,
          targetType: f.targetType,
          targetId: f.targetId,
          ...resolved,
        };
      })
    );
    return { data };
  }

  private async resolveTarget(
    targetType: FavoriteTargetType,
    targetId: string
  ) {
    if (targetType === 'PROGRAM') {
      const row = await this.prisma.program.findUnique({
        where: { id: targetId },
        select: {
          title: true,
          slug: true,
          status: true,
          organization: { select: { slug: true, status: true } },
        },
      });
      if (
        !row ||
        row.status !== 'PUBLISHED' ||
        row.organization.status !== 'PUBLISHED'
      )
        return { name: null, href: null, available: false };
      return {
        name: row.title,
        href: `/organizations/${row.organization.slug}/programs/${row.slug}`,
        available: true,
      };
    }
    if (targetType === 'ORGANIZATION') {
      const row = await this.prisma.organization.findUnique({
        where: { id: targetId },
        select: { name: true, slug: true, status: true },
      });
      if (!row || row.status !== 'PUBLISHED')
        return { name: null, href: null, available: false };
      return {
        name: row.name,
        href: `/organizations/${row.slug}`,
        available: true,
      };
    }
    if (targetType === 'ALTERNANCE_OFFER') {
      const row = await this.prisma.alternanceOffer.findUnique({
        where: { id: targetId },
        select: {
          title: true,
          slug: true,
          status: true,
          organization: { select: { slug: true } },
        },
      });
      if (!row || row.status !== 'PUBLISHED')
        return { name: null, href: null, available: false };
      return {
        name: row.title,
        href: `/organizations/${row.organization.slug}/offers/${row.slug}`,
        available: true,
      };
    }
    if (targetType === 'SCHOLARSHIP') {
      const row = await this.prisma.scholarship.findUnique({
        where: { id: targetId },
        select: { title: true, slug: true, status: true },
      });
      if (!row || row.status !== 'PUBLISHED')
        return { name: null, href: null, available: false };
      return {
        name: row.title,
        href: `/scholarships/${row.slug}`,
        available: true,
      };
    }
    return { name: null, href: null, available: false };
  }
}
