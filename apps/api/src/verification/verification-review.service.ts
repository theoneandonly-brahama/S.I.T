import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type VerificationRequest } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { VerificationNotificationService } from '../notification/verification-notification.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadService } from '../upload/upload.service.js';
import { UploadSignedAccessDto } from '../upload/dto/upload.dto.js';
import {
  DECISION_EVENT_BY_DECISION,
  InvalidVerificationReasonError,
  normalizeDecisionReason,
  transitionVerificationState,
  type VerificationDecision,
  type VerificationRejectionReasonInput,
} from './verification-request.domain.js';

/** Review row with immutable evidence, full flags and file metadata loaded. */
export type VerificationReviewRow = Prisma.VerificationRequestGetPayload<{
  include: {
    evidence: { include: { flags: true; upload: true } };
  };
}>;

/**
 * Reviewer-only operations. The queue never mutates state; the decision
 * endpoint uses a conditional update so only one decision can win. The reason
 * and durable notification are written in that same transaction.
 */
@Injectable()
export class VerificationReviewService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(VerificationNotificationService)
    private readonly notifications: VerificationNotificationService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(UploadService) private readonly uploads: UploadService
  ) {}

  /** Oldest pending requests first, with evidence, full flags and metadata. */
  async queue(): Promise<VerificationReviewRow[]> {
    return this.prisma.verificationRequest.findMany({
      where: { state: 'pending' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        evidence: {
          orderBy: [{ attemptNumber: 'asc' }, { slot: 'asc' }],
          include: {
            flags: { orderBy: { createdAt: 'asc' } },
            upload: true,
          },
        },
      },
    });
  }

  /**
   * Returns a short-lived provider URL for one evidence upload. Role checking
   * lives in the controller; this method adds the request-bound and self-review
   * checks so a sub-administrator cannot turn the route into a generic file
   * reader.
   */
  async evidenceAccess(
    reviewerId: string,
    requestId: string,
    uploadId: string
  ): Promise<UploadSignedAccessDto> {
    const request = await this.prisma.verificationRequest.findUnique({
      where: { id: requestId },
      include: {
        evidence: {
          where: { uploadId },
          select: { uploadId: true },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Verification request not found.');
    }
    if (request.studentId === reviewerId) {
      throw new ForbiddenException(
        'A reviewer cannot open their own verification evidence.'
      );
    }
    if (request.state !== 'pending') {
      throw new ConflictException(
        'Evidence is available only while the request is pending.'
      );
    }
    if (request.evidence.length === 0) {
      throw new NotFoundException(
        'Upload is not evidence for this verification request.'
      );
    }

    return this.uploads.getEvidenceAccess(uploadId);
  }

  async decide(
    reviewerId: string,
    requestId: string,
    decision: VerificationDecision,
    reason?: VerificationRejectionReasonInput
  ): Promise<VerificationRequest> {
    const normalizedReason = this.reasonOrBadRequest(decision, reason);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.verificationRequest.findFirst({
        where: { id: requestId },
      });
      if (!current) {
        throw new NotFoundException('Verification request not found.');
      }
      if (current.studentId === reviewerId) {
        throw new ForbiddenException(
          'A reviewer cannot decide their own verification request.'
        );
      }
      if (current.state !== 'pending') {
        throw new ConflictException(
          'Only a pending verification request can be decided.'
        );
      }

      const nextState = transitionVerificationState(
        current.state,
        DECISION_EVENT_BY_DECISION[decision]
      );
      const actorRef = await this.audit.actorRefFor(tx, reviewerId);

      const updated = await tx.verificationRequest.updateMany({
        where: {
          id: requestId,
          studentId: current.studentId,
          correlationId: current.correlationId,
          attemptCount: current.attemptCount,
          state: current.state,
        },
        data: {
          state: nextState,
          rejectionCategory: normalizedReason?.category ?? null,
          rejectionDetail: normalizedReason?.detail ?? null,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'The verification request changed concurrently.'
        );
      }

      const updatedRequest = await tx.verificationRequest.findUniqueOrThrow({
        where: { id: requestId },
      });

      await this.audit.record(tx, {
        requestId,
        correlationId: current.correlationId,
        actorRef,
        actorKind: 'REVIEWER',
        transition: DECISION_EVENT_BY_DECISION[decision],
        fromState: current.state,
        toState: nextState,
      });

      await this.notifications.record(tx, {
        requestId,
        accountId: current.studentId,
        correlationId: current.correlationId,
        decision,
        reason: normalizedReason,
      });

      return updatedRequest;
    });
  }

  private reasonOrBadRequest(
    decision: VerificationDecision,
    reason?: VerificationRejectionReasonInput
  ) {
    try {
      return normalizeDecisionReason(decision, reason);
    } catch (error) {
      if (error instanceof InvalidVerificationReasonError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }
}
