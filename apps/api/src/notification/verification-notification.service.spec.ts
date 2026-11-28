import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MailCarrierService } from '../mail/mail-carrier.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { VerificationNotificationService } from './verification-notification.service.js';

const tx = {
  account: { findUniqueOrThrow: vi.fn() },
  verificationNotification: { create: vi.fn() },
};

const prisma = {
  verificationNotification: {
    findMany: vi.fn(),
    count: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
} as unknown as PrismaService;

const mail = {
  sendStrict: vi.fn(),
} as unknown as MailCarrierService;

const service = new VerificationNotificationService(prisma, mail);

beforeEach(() => {
  vi.resetAllMocks();
  tx.account.findUniqueOrThrow.mockResolvedValue({
    email: 'student@example.test',
  });
  tx.verificationNotification.create.mockResolvedValue({
    id: 'notification-id',
  });
  mail.sendStrict.mockResolvedValue(undefined);
});

describe('VerificationNotificationService', () => {
  it('stores one notification and sends the matching strict mail', async () => {
    const result = await service.record(tx as never, {
      requestId: 'request-id',
      accountId: 'student-id',
      correlationId: 'stable-correlation-id',
      decision: 'rejected',
      reason: {
        category: 'DOCUMENT_QUALITY',
        detail: 'Identity document is blurred.',
      },
    });

    expect(result).toEqual({ id: 'notification-id' });
    expect(tx.account.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id: 'student-id' },
      select: { email: true },
    });
    expect(tx.verificationNotification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        requestId: 'request-id',
        accountId: 'student-id',
        correlationId: 'stable-correlation-id',
        type: 'REJECTED',
        title: 'Verification update',
      }),
    });
    const body = tx.verificationNotification.create.mock.calls[0][0].data
      .body as string;
    expect(body).toContain('Document quality');
    expect(mail.sendStrict).toHaveBeenCalledWith({
      to: 'student@example.test',
      subject: 'S.I.T verification update',
      text: expect.stringContaining(body),
    });
  });

  it('propagates a strict mail failure for the caller transaction', async () => {
    mail.sendStrict.mockRejectedValue(new Error('provider offline'));

    await expect(
      service.record(tx as never, {
        requestId: 'request-id',
        accountId: 'student-id',
        correlationId: 'stable-correlation-id',
        decision: 'approved',
      })
    ).rejects.toThrow('provider offline');
  });

  it('reads the owning account notifications newest first', async () => {
    prisma.verificationNotification.findMany.mockResolvedValue([]);

    await expect(service.findMine('student-id')).resolves.toEqual([]);
    expect(prisma.verificationNotification.findMany).toHaveBeenCalledWith({
      where: { accountId: 'student-id' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('counts unread notifications for the account', async () => {
    prisma.verificationNotification.count.mockResolvedValue(2);
    await expect(service.unreadCount('student-id')).resolves.toBe(2);
    expect(prisma.verificationNotification.count).toHaveBeenCalledWith({
      where: { accountId: 'student-id', readAt: null },
    });
  });

  it('marks one owned notification read', async () => {
    prisma.verificationNotification.findFirst.mockResolvedValue({
      id: 'n1',
      readAt: null,
    });
    prisma.verificationNotification.update.mockResolvedValue({
      id: 'n1',
      readAt: new Date(),
    });
    const res = await service.markRead('student-id', 'n1');
    expect(res.id).toBe('n1');
    expect(prisma.verificationNotification.update).toHaveBeenCalled();
  });

  it('marks all unread notifications read', async () => {
    prisma.verificationNotification.updateMany.mockResolvedValue({ count: 3 });
    await expect(service.markAllRead('student-id')).resolves.toEqual({
      updated: 3,
    });
  });
});
