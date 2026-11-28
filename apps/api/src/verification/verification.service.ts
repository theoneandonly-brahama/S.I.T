import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  Prisma,
  type UploadPurpose,
  type VerificationRequest,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  UploadService,
  type OwnedUploadReference,
} from '../upload/upload.service.js';
import {
  InvalidVerificationTransitionError,
  VerificationAttemptLimitError,
  transitionVerificationState,
  type VerificationOrigin,
  type VerificationState,
} from './verification-request.domain.js';
import {
  DuplicateDetectionService,
  type DetectedDuplicateFlag,
} from './duplicate-detection.service.js';

export interface VerificationUploadInput {
  identityUploadId: string;
  diplomaUploadId: string;
}

/** Request row with its immutable evidence and advisory flags loaded. */
export type VerificationStatusRow = Prisma.VerificationRequestGetPayload<{
  include: { evidence: { include: { flags: true } } };
}>;

@Injectable()
export class VerificationService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(UploadService) private readonly uploads: UploadService,
    @Inject(DuplicateDetectionService)
    private readonly duplicates: DuplicateDetectionService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  async create(
    studentId: string,
    input: VerificationUploadInput
  ): Promise<VerificationRequest> {
    const existing = await this.prisma.verificationRequest.findUnique({
      where: { studentId },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        'A verification request already exists for this student.'
      );
    }

    const owned = await this.assertOwnedEvidence(studentId, input);
    const flags = await this.duplicates.detect(owned);
    const state = this.transitionOrConflict('no_request', 'submit', 1);

    return this.prisma.$transaction(async (tx) => {
      const actorRef = await this.audit.actorRefFor(tx, studentId);
      let created: VerificationRequest;
      try {
        created = await tx.verificationRequest.create({
          data: {
            correlationId: randomUUID(),
            studentId,
            state,
            attemptCount: 1,
            identityUploadId: input.identityUploadId,
            diplomaUploadId: input.diplomaUploadId,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictException(
            'A verification request already exists for this student.'
          );
        }
        throw error;
      }

      await this.audit.record(tx, {
        requestId: created.id,
        correlationId: created.correlationId,
        actorRef,
        actorKind: 'STUDENT',
        transition: 'submit',
        fromState: 'no_request',
        toState: state,
      });
      await this.persistEvidence(tx, created.id, 1, input, flags);
      return created;
    });
  }

  async submit(
    studentId: string,
    requestId: string,
    input: VerificationUploadInput
  ): Promise<VerificationRequest> {
    const owned = await this.assertOwnedEvidence(studentId, input);
    const flags = await this.duplicates.detect(owned);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.verificationRequest.findFirst({
        where: { id: requestId, studentId },
      });
      if (!current) {
        throw new NotFoundException('Verification request not found.');
      }

      const nextAttempt = current.attemptCount + 1;
      const nextState = this.transitionOrConflict(
        current.state,
        'submit',
        nextAttempt
      );
      const actorRef = await this.audit.actorRefFor(tx, studentId);

      const updated = await tx.verificationRequest.updateMany({
        where: {
          id: requestId,
          studentId,
          correlationId: current.correlationId,
          attemptCount: current.attemptCount,
          state: current.state,
        },
        data: {
          state: nextState,
          attemptCount: nextAttempt,
          identityUploadId: input.identityUploadId,
          diplomaUploadId: input.diplomaUploadId,
          rejectionCategory: null,
          rejectionDetail: null,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'The verification request changed concurrently.'
        );
      }

      await this.audit.record(tx, {
        requestId,
        correlationId: current.correlationId,
        actorRef,
        actorKind: 'STUDENT',
        transition: 'submit',
        fromState: current.state,
        toState: nextState,
      });
      await this.persistEvidence(tx, requestId, nextAttempt, input, flags);

      return tx.verificationRequest.findUniqueOrThrow({
        where: { id: requestId },
      });
    });
  }

  /**
   * Returns the student's latest request with its evidence history. If there
   * is no aggregate, there is no persisted state to project; callers receive
   * 404 rather than a synthetic state outside the figure.
   */
  async getStatus(studentId: string): Promise<VerificationStatusRow> {
    const request = await this.prisma.verificationRequest.findFirst({
      where: { studentId },
      orderBy: { createdAt: 'desc' },
      include: {
        evidence: {
          orderBy: [{ attemptNumber: 'asc' }, { slot: 'asc' }],
          include: { flags: { orderBy: { createdAt: 'asc' } } },
        },
      },
    });

    if (!request) {
      throw new NotFoundException('Verification request not found.');
    }

    return request;
  }

  /**
   * Writes one immutable snapshot per slot. Flags reference the snapshot, not
   * the mutable request, so a later resubmission preserves the earlier match.
   */
  private async persistEvidence(
    tx: Prisma.TransactionClient,
    requestId: string,
    attemptNumber: number,
    input: VerificationUploadInput,
    flags: readonly DetectedDuplicateFlag[]
  ): Promise<void> {
    const identity = await tx.verificationEvidence.create({
      data: {
        requestId,
        attemptNumber,
        slot: 'IDENTITY',
        uploadId: input.identityUploadId,
      },
    });
    const diploma = await tx.verificationEvidence.create({
      data: {
        requestId,
        attemptNumber,
        slot: 'DIPLOMA',
        uploadId: input.diplomaUploadId,
      },
    });

    const evidenceIdBySlot = {
      IDENTITY: identity.id,
      DIPLOMA: diploma.id,
    };

    for (const flag of flags) {
      await tx.verificationDuplicateFlag.create({
        data: {
          evidenceId: evidenceIdBySlot[flag.slot],
          slot: flag.slot,
          severity: flag.severity,
          matchedUploadId: flag.matchedUploadId,
          createdAt: flag.createdAt,
        },
      });
    }
  }

  private async assertOwnedEvidence(
    studentId: string,
    input: VerificationUploadInput
  ): Promise<OwnedUploadReference[]> {
    if (input.identityUploadId === input.diplomaUploadId) {
      throw new BadRequestException(
        'Identity document and diploma must be different uploads.'
      );
    }

    const owned = await this.uploads.findOwnedByIds(studentId, [
      input.identityUploadId,
      input.diplomaUploadId,
    ]);
    const byId = new Map(owned.map((upload) => [upload.id, upload]));

    const expected: ReadonlyArray<{
      uploadId: string;
      purpose: UploadPurpose;
      error: string;
    }> = [
      {
        uploadId: input.identityUploadId,
        purpose: 'VERIFICATION_IDENTITY',
        error: 'Identity document must use the VERIFICATION_IDENTITY purpose.',
      },
      {
        uploadId: input.diplomaUploadId,
        purpose: 'VERIFICATION_DIPLOMA',
        error: 'Diploma must use the VERIFICATION_DIPLOMA purpose.',
      },
    ];

    for (const slot of expected) {
      const upload = byId.get(slot.uploadId);
      if (!upload) {
        throw new BadRequestException(
          'One or more uploads do not belong to the student.'
        );
      }
      if (upload.purpose !== slot.purpose) {
        throw new BadRequestException(slot.error);
      }
    }

    return owned;
  }

  private transitionOrConflict(
    from: VerificationOrigin,
    event: 'submit',
    resultingAttemptCount: number
  ): VerificationState {
    try {
      return transitionVerificationState(from, event, resultingAttemptCount);
    } catch (error) {
      if (
        error instanceof VerificationAttemptLimitError ||
        error instanceof InvalidVerificationTransitionError
      ) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }
}
