import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type VerificationNotification } from '@prisma/client';
import { MailCarrierService } from '../mail/mail-carrier.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  VerificationDecision,
  VerificationRejectionReason,
} from '../verification/verification-request.domain.js';
import { buildVerificationMessage } from './verification-message.builder.js';

export interface RecordDecisionNotificationInput {
  requestId: string;
  accountId: string;
  correlationId: string;
  decision: VerificationDecision;
  reason?: VerificationRejectionReason;
}

/**
 * Durable in-app notification writer and reader. The row is the source of
 * truth; mail is sent strictly so a delivery failure rolls the decision back.
 */
@Injectable()
export class VerificationNotificationService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MailCarrierService) private readonly mail: MailCarrierService
  ) {}

  async record(
    tx: Prisma.TransactionClient,
    input: RecordDecisionNotificationInput
  ): Promise<VerificationNotification> {
    const account = await tx.account.findUniqueOrThrow({
      where: { id: input.accountId },
      select: { email: true },
    });

    const content = buildVerificationMessage({
      to: account.email,
      decision: input.decision,
      correlationId: input.correlationId,
      reason: input.reason,
    });

    const notification = await tx.verificationNotification.create({
      data: {
        requestId: input.requestId,
        accountId: input.accountId,
        correlationId: input.correlationId,
        type: content.type,
        title: content.title,
        body: content.body,
      },
    });

    await this.mail.sendStrict(content.mail);
    return notification;
  }

  async findMine(accountId: string): Promise<VerificationNotification[]> {
    return this.prisma.verificationNotification.findMany({
      where: { accountId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async unreadCount(accountId: string): Promise<number> {
    return this.prisma.verificationNotification.count({
      where: { accountId, readAt: null },
    });
  }

  async markRead(
    accountId: string,
    id: string
  ): Promise<VerificationNotification> {
    const existing = await this.prisma.verificationNotification.findFirst({
      where: { id, accountId },
    });
    if (!existing) throw new NotFoundException('Notification not found.');
    if (existing.readAt) return existing;
    return this.prisma.verificationNotification.update({
      where: { id },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(accountId: string): Promise<{ updated: number }> {
    const result = await this.prisma.verificationNotification.updateMany({
      where: { accountId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }
}
