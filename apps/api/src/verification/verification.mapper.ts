import type { VerificationRequest } from '@prisma/client';
import { VERIFICATION_STATE_LABELS } from './verification-request.domain.js';
import type {
  VerificationRejectionReasonDto,
  VerificationRequestResponseDto,
} from './dto/verification-request.dto.js';

/**
 * One projection from persisted state to the exact figure label. Used by both
 * the student and reviewer responses so their state vocabulary cannot drift.
 */
export function toVerificationRequestResponse(
  row: VerificationRequest
): VerificationRequestResponseDto {
  return {
    id: row.id,
    correlationId: row.correlationId,
    studentId: row.studentId,
    state: row.state,
    stateLabel: VERIFICATION_STATE_LABELS[row.state],
    attemptCount: row.attemptCount,
    identityUploadId: row.identityUploadId,
    diplomaUploadId: row.diplomaUploadId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Structured reason for the student status projection; null otherwise. */
export function toVerificationRejectionReason(
  row: VerificationRequest
): VerificationRejectionReasonDto | null {
  if (
    row.state !== 'rejected' ||
    !row.rejectionCategory ||
    !row.rejectionDetail
  ) {
    return null;
  }

  return {
    category: row.rejectionCategory,
    detail: row.rejectionDetail,
  };
}
