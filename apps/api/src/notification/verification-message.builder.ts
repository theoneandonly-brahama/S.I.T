import type { MailMessage } from '../mail/mail-contract.js';
import {
  VERIFICATION_REJECTION_CATEGORY_LABELS,
  type VerificationDecision,
  type VerificationRejectionReason,
} from '../verification/verification-request.domain.js';

export interface VerificationMessageInput {
  to: string;
  decision: VerificationDecision;
  correlationId: string;
  reason?: VerificationRejectionReason;
}

export interface VerificationMessageContent {
  type: 'APPROVED' | 'REJECTED';
  title: string;
  body: string;
  mail: MailMessage;
}

/**
 * One template feeds both the stored in-app notification and the secondary
 * mail message. No document content is copied into either output.
 */
export function buildVerificationMessage(
  input: VerificationMessageInput
): VerificationMessageContent {
  if (input.decision === 'approved') {
    const title = 'Verification approved';
    const body = `Your verification request ${input.correlationId} was approved.`;
    return {
      type: 'APPROVED',
      title,
      body,
      mail: {
        to: input.to,
        subject: 'S.I.T verification approved',
        text: `${body}\n\nYou can review your status in your account.`,
      },
    };
  }

  const category = input.reason
    ? VERIFICATION_REJECTION_CATEGORY_LABELS[input.reason.category]
    : 'Review decision';
  const detail = input.reason?.detail ?? 'No additional detail was supplied.';
  const title = 'Verification update';
  const body = `Your verification request ${input.correlationId} was rejected.\n${category}: ${detail}`;
  return {
    type: 'REJECTED',
    title,
    body,
    mail: {
      to: input.to,
      subject: 'S.I.T verification update',
      text: `${body}\n\nYou can review your status and resubmit where eligible.`,
    },
  };
}
