import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizationMembershipService } from './organization-membership.service.js';

const tx = {
  organizationMembership: {
    create: vi.fn(),
    update: vi.fn(),
  },
};

const prisma = {
  organization: { findUnique: vi.fn() },
  account: { findUnique: vi.fn() },
  organizationMembership: {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
};

const audit = {
  actorRefFor: vi.fn().mockResolvedValue('actor-ref'),
  recordOrganizationMembership: vi.fn().mockResolvedValue(undefined),
};

describe('OrganizationMembershipService', () => {
  let service: OrganizationMembershipService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(
      async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)
    );
    audit.actorRefFor.mockResolvedValue('actor-ref');
    service = new OrganizationMembershipService(
      prisma as never,
      audit as never
    );
  });

  it('assigns an active membership', async () => {
    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1' });
    prisma.account.findUnique.mockResolvedValue({
      id: 'acc-2',
      isBanned: false,
    });
    tx.organizationMembership.create.mockResolvedValue({
      id: 'mem-1',
      status: 'ACTIVE',
    });

    await service.assign('org-1', 'admin-1', {
      accountId: 'acc-2',
      role: 'ORGANIZATION_ADMIN',
    });

    expect(tx.organizationMembership.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        accountId: 'acc-2',
        role: 'ORGANIZATION_ADMIN',
        status: 'ACTIVE',
        createdByAccountId: 'admin-1',
      },
    });
    expect(audit.recordOrganizationMembership).toHaveBeenCalled();
  });

  it('rejects missing org/account, banned account, and duplicates', async () => {
    prisma.organization.findUnique.mockResolvedValue(null);
    await expect(
      service.assign('org-1', 'admin-1', {
        accountId: 'acc-2',
        role: 'ORGANIZATION_MEMBER',
      })
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1' });
    prisma.account.findUnique.mockResolvedValue(null);
    await expect(
      service.assign('org-1', 'admin-1', {
        accountId: 'acc-2',
        role: 'ORGANIZATION_MEMBER',
      })
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.account.findUnique.mockResolvedValue({
      id: 'acc-2',
      isBanned: true,
    });
    await expect(
      service.assign('org-1', 'admin-1', {
        accountId: 'acc-2',
        role: 'ORGANIZATION_MEMBER',
      })
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.account.findUnique.mockResolvedValue({
      id: 'acc-2',
      isBanned: false,
    });
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      } as never)
    );
    await expect(
      service.assign('org-1', 'admin-1', {
        accountId: 'acc-2',
        role: 'ORGANIZATION_MEMBER',
      })
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lists memberships for an existing organization', async () => {
    prisma.organization.findUnique.mockResolvedValue({ id: 'org-1' });
    prisma.organizationMembership.findMany.mockResolvedValue([{ id: 'mem-1' }]);
    const result = await service.listByOrganization('org-1');
    expect(result).toEqual([{ id: 'mem-1' }]);
    expect(prisma.organizationMembership.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org-1' },
      orderBy: [{ createdAt: 'asc' }],
    });
  });

  it('updates membership role/status and rejects missing membership', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({
      id: 'mem-1',
      status: 'ACTIVE',
    });
    tx.organizationMembership.update.mockResolvedValue({
      id: 'mem-1',
      status: 'REVOKED',
    });

    await service.update('org-1', 'mem-1', 'admin-1', { status: 'REVOKED' });
    expect(tx.organizationMembership.update).toHaveBeenCalledWith({
      where: { id: 'mem-1' },
      data: { status: 'REVOKED' },
    });
    expect(audit.recordOrganizationMembership).toHaveBeenCalled();

    prisma.organizationMembership.findFirst.mockResolvedValue(null);
    await expect(
      service.update('org-1', 'missing', 'admin-1', { status: 'REVOKED' })
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
