import { ApiError } from '../api/client.ts';
import type { BadgeTone } from '../components/ui/StatusBadge.tsx';
import type {
  StudentVerificationEvidenceResponse,
  VerificationEvidenceSlot,
  VerificationState,
} from '@sit/contract';

export const VERIFICATION_SLOT_LABELS: Readonly<
  Record<VerificationEvidenceSlot, string>
> = {
  IDENTITY: 'Identity document',
  DIPLOMA: 'Diploma',
};

export const VERIFICATION_STATE_TONES: Readonly<
  Record<VerificationState, BadgeTone>
> = {
  pending: 'brand',
  approved: 'success',
  rejected: 'danger',
  exhausted: 'danger',
};

/** Human-readable timestamp that does not depend on server locale. */
export function formatVerificationDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/** Normalise any thrown API failure into messages safe to render. */
export function verificationErrorMessages(error: unknown): string[] {
  if (error instanceof ApiError) {
    return error.messages;
  }
  if (error instanceof Error && error.message) {
    return [error.message];
  }
  return ['Something went wrong. Please try again.'];
}

/** Client-side mirror of the two-slot evidence rule. */
export function validateEvidenceSelection(
  identityUploadId: string,
  diplomaUploadId: string
): string[] {
  const messages: string[] = [];
  if (!identityUploadId) {
    messages.push('Select an identity document.');
  }
  if (!diplomaUploadId) {
    messages.push('Select a diploma.');
  }
  if (identityUploadId && identityUploadId === diplomaUploadId) {
    messages.push('The same upload cannot fill both evidence slots.');
  }
  return messages;
}

/** Latest attempt first, then the stable slot order used by the figure. */
export function latestStudentEvidence(
  evidence: readonly StudentVerificationEvidenceResponse[]
): StudentVerificationEvidenceResponse[] {
  if (evidence.length === 0) {
    return [];
  }
  const latest = Math.max(...evidence.map((row) => row.attemptNumber));
  const order: Record<VerificationEvidenceSlot, number> = {
    IDENTITY: 0,
    DIPLOMA: 1,
  };
  return evidence
    .filter((row) => row.attemptNumber === latest)
    .slice()
    .sort((a, b) => order[a.slot] - order[b.slot]);
}
