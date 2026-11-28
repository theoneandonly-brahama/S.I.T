/**
 * Verification request aggregate rules.
 *
 * The state keys and labels come from fig:r2_state_verification and are kept
 * here so every caller uses the same vocabulary. This module is deliberately
 * pure: it has no Prisma or Nest imports, so the invariants can be tested
 * exhaustively without a database or an HTTP context.
 *
 * `no_request` is the figure's initial pseudo-state. It is never persisted;
 * it exists only so the submit transition can be checked from the beginning
 * of the lifecycle.
 */

export type VerificationState =
  'pending' | 'approved' | 'rejected' | 'exhausted';
export type VerificationOrigin = 'no_request' | VerificationState;
export type VerificationEvent = 'submit' | 'approve' | 'reject';
export type VerificationDecision = 'approved' | 'rejected';

export const MAX_VERIFICATION_ATTEMPTS = 3;

/** Exact label of the initial pseudo-state in the figure. */
export const VERIFICATION_INITIAL_LABEL = 'No request';

/** Exact descriptive labels of the four persisted states in the figure. */
export const VERIFICATION_STATE_LABELS: Readonly<
  Record<VerificationState, string>
> = {
  pending: 'pending - awaiting review',
  approved: 'approved - verified profile derived',
  rejected: 'rejected - attempt 1 or 2',
  exhausted: 'rejected - attempt 3, terminal',
};

/** Thrown when a state/event pair is not present in the figure. */
export class InvalidVerificationTransitionError extends Error {
  constructor(
    readonly from: VerificationOrigin,
    readonly event: VerificationEvent
  ) {
    super(`Cannot ${event} from ${from}.`);
    this.name = 'InvalidVerificationTransitionError';
  }
}

/** Thrown when a submission would exceed the three-attempt bound. */
export class VerificationAttemptLimitError extends Error {
  constructor(readonly attemptedCount: number) {
    super(
      `A verification request cannot exceed ${MAX_VERIFICATION_ATTEMPTS} attempts.`
    );
    this.name = 'VerificationAttemptLimitError';
  }
}

type DecisionEvent = Exclude<VerificationEvent, 'submit'>;

export const VERIFICATION_DECISIONS: readonly VerificationDecision[] = [
  'approved',
  'rejected',
];

export const DECISION_EVENT_BY_DECISION: Readonly<
  Record<VerificationDecision, DecisionEvent>
> = {
  approved: 'approve',
  rejected: 'reject',
};

/** General reason categories; the reviewer supplies the specific detail. */
export type VerificationRejectionCategory =
  | 'DOCUMENT_QUALITY'
  | 'DOCUMENT_MISMATCH'
  | 'EVIDENCE_INCOMPLETE'
  | 'ELIGIBILITY_NOT_MET'
  | 'SUSPECTED_DUPLICATE'
  | 'OTHER';

export const VERIFICATION_REJECTION_CATEGORIES: readonly VerificationRejectionCategory[] =
  [
    'DOCUMENT_QUALITY',
    'DOCUMENT_MISMATCH',
    'EVIDENCE_INCOMPLETE',
    'ELIGIBILITY_NOT_MET',
    'SUSPECTED_DUPLICATE',
    'OTHER',
  ];

export const VERIFICATION_REJECTION_CATEGORY_LABELS: Readonly<
  Record<VerificationRejectionCategory, string>
> = {
  DOCUMENT_QUALITY: 'Document quality',
  DOCUMENT_MISMATCH: 'Document details do not match',
  EVIDENCE_INCOMPLETE: 'Evidence incomplete',
  ELIGIBILITY_NOT_MET: 'Eligibility requirement not met',
  SUSPECTED_DUPLICATE: 'Suspected duplicate document',
  OTHER: 'Other reason',
};

export const MAX_REJECTION_REASON_DETAIL_LENGTH = 1000;

export interface VerificationRejectionReasonInput {
  category: VerificationRejectionCategory;
  detail: string;
}

export interface VerificationRejectionReason {
  category: VerificationRejectionCategory;
  detail: string;
}

/** Thrown when a decision carries a reason in the wrong shape or state. */
export class InvalidVerificationReasonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidVerificationReasonError';
  }
}

/**
 * Reasons exist only on rejection. Approval entries are refused so a stale
 * reviewer payload cannot silently become an approval with hidden comments.
 */
export function normalizeDecisionReason(
  decision: VerificationDecision,
  reason: VerificationRejectionReasonInput | undefined
): VerificationRejectionReason | undefined {
  if (decision === 'approved') {
    if (reason !== undefined) {
      throw new InvalidVerificationReasonError(
        'An approval cannot carry a rejection reason.'
      );
    }
    return undefined;
  }

  if (!reason) {
    throw new InvalidVerificationReasonError(
      'A rejection reason category and detail are required.'
    );
  }
  if (
    !VERIFICATION_REJECTION_CATEGORIES.includes(
      reason.category as VerificationRejectionCategory
    )
  ) {
    throw new InvalidVerificationReasonError(
      'The rejection reason category is not accepted.'
    );
  }
  if (typeof reason.detail !== 'string') {
    throw new InvalidVerificationReasonError(
      'A rejection reason detail is required.'
    );
  }

  const detail = reason.detail.trim();
  if (!detail) {
    throw new InvalidVerificationReasonError(
      'A rejection reason detail is required.'
    );
  }
  if (detail.length > MAX_REJECTION_REASON_DETAIL_LENGTH) {
    throw new InvalidVerificationReasonError(
      `A rejection reason detail cannot exceed ${MAX_REJECTION_REASON_DETAIL_LENGTH} characters.`
    );
  }

  return { category: reason.category, detail };
}

const DECISION_TRANSITIONS: Readonly<
  Record<
    VerificationState,
    Partial<Readonly<Record<DecisionEvent, VerificationState>>>
  >
> = {
  pending: { approve: 'approved', reject: 'rejected' },
  approved: {},
  rejected: {},
  exhausted: {},
};

/**
 * Returns the next state for an event, or refuses the transition.
 *
 * Submission is special because it also consumes an attempt. The caller
 * passes the count that would result from accepting the submission; the
 * service is responsible for persisting that same value atomically.
 */
export function transitionVerificationState(
  from: VerificationOrigin,
  event: VerificationEvent,
  resultingAttemptCount?: number
): VerificationState {
  if (event === 'submit') {
    return transitionOnSubmit(from, resultingAttemptCount);
  }

  const next =
    from === 'no_request' ? undefined : DECISION_TRANSITIONS[from][event];
  if (!next) {
    throw new InvalidVerificationTransitionError(from, event);
  }
  return next;
}

function transitionOnSubmit(
  from: VerificationOrigin,
  resultingAttemptCount?: number
): VerificationState {
  if (resultingAttemptCount === undefined) {
    throw new InvalidVerificationTransitionError(from, 'submit');
  }

  if (!Number.isInteger(resultingAttemptCount) || resultingAttemptCount < 1) {
    throw new InvalidVerificationTransitionError(from, 'submit');
  }

  if (resultingAttemptCount > MAX_VERIFICATION_ATTEMPTS) {
    throw new VerificationAttemptLimitError(resultingAttemptCount);
  }

  if (from === 'no_request') {
    if (resultingAttemptCount !== 1) {
      throw new InvalidVerificationTransitionError(from, 'submit');
    }
    return 'pending';
  }

  if (from === 'rejected') {
    return resultingAttemptCount === MAX_VERIFICATION_ATTEMPTS
      ? 'exhausted'
      : 'pending';
  }

  throw new InvalidVerificationTransitionError(from, 'submit');
}
