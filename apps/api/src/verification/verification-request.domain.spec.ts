import { describe, expect, it } from 'vitest';
import {
  DECISION_EVENT_BY_DECISION,
  InvalidVerificationReasonError,
  InvalidVerificationTransitionError,
  MAX_REJECTION_REASON_DETAIL_LENGTH,
  MAX_VERIFICATION_ATTEMPTS,
  VerificationAttemptLimitError,
  VERIFICATION_DECISIONS,
  VERIFICATION_INITIAL_LABEL,
  VERIFICATION_REJECTION_CATEGORIES,
  VERIFICATION_REJECTION_CATEGORY_LABELS,
  VERIFICATION_STATE_LABELS,
  normalizeDecisionReason,
  transitionVerificationState,
  type VerificationEvent,
  type VerificationOrigin,
} from './verification-request.domain.js';

describe('verification request domain rules', () => {
  it('exposes the figure labels unchanged', () => {
    expect(VERIFICATION_INITIAL_LABEL).toBe('No request');
    expect(VERIFICATION_STATE_LABELS).toEqual({
      pending: 'pending - awaiting review',
      approved: 'approved - verified profile derived',
      rejected: 'rejected - attempt 1 or 2',
      exhausted: 'rejected - attempt 3, terminal',
    });
  });

  it('starts the lifecycle with a first submission', () => {
    expect(transitionVerificationState('no_request', 'submit', 1)).toBe(
      'pending'
    );
  });

  it('allows review decisions only from pending', () => {
    expect(transitionVerificationState('pending', 'approve')).toBe('approved');
    expect(transitionVerificationState('pending', 'reject')).toBe('rejected');
  });

  it('resubmits from rejected while attempts remain', () => {
    expect(transitionVerificationState('rejected', 'submit', 2)).toBe(
      'pending'
    );
  });

  it('moves to exhausted when the third attempt is submitted', () => {
    expect(
      transitionVerificationState(
        'rejected',
        'submit',
        MAX_VERIFICATION_ATTEMPTS
      )
    ).toBe('exhausted');
  });

  it('refuses a fourth submission with the attempt-limit error', () => {
    expect(() =>
      transitionVerificationState('exhausted', 'submit', 4)
    ).toThrowError(VerificationAttemptLimitError);
  });

  it('refuses illegal state and event pairs', () => {
    const illegal: Array<[VerificationOrigin, VerificationEvent]> = [
      ['no_request', 'approve'],
      ['no_request', 'reject'],
      ['pending', 'submit'],
      ['approved', 'submit'],
      ['approved', 'approve'],
      ['approved', 'reject'],
      ['rejected', 'approve'],
      ['rejected', 'reject'],
      ['exhausted', 'approve'],
      ['exhausted', 'reject'],
    ];

    for (const [from, event] of illegal) {
      expect(() => transitionVerificationState(from, event, 2)).toThrowError(
        InvalidVerificationTransitionError
      );
    }
  });

  it('refuses malformed attempt counts', () => {
    expect(() =>
      transitionVerificationState('rejected', 'submit', 0)
    ).toThrowError(InvalidVerificationTransitionError);
    expect(() =>
      transitionVerificationState('rejected', 'submit', 1.5)
    ).toThrowError(InvalidVerificationTransitionError);
    expect(() =>
      transitionVerificationState('no_request', 'submit', 2)
    ).toThrowError(InvalidVerificationTransitionError);
  });

  it('maps the two decision values to pending-only transitions', () => {
    expect(VERIFICATION_DECISIONS).toEqual(['approved', 'rejected']);
    expect(DECISION_EVENT_BY_DECISION).toEqual({
      approved: 'approve',
      rejected: 'reject',
    });
    expect(
      transitionVerificationState(
        'pending',
        DECISION_EVENT_BY_DECISION.approved
      )
    ).toBe('approved');
    expect(
      transitionVerificationState(
        'pending',
        DECISION_EVENT_BY_DECISION.rejected
      )
    ).toBe('rejected');
  });

  it('accepts a trimmed reason only on rejection', () => {
    expect(normalizeDecisionReason('approved', undefined)).toBeUndefined();
    expect(
      normalizeDecisionReason('rejected', {
        category: 'DOCUMENT_QUALITY',
        detail: '  Identity photo is blurred.  ',
      })
    ).toEqual({
      category: 'DOCUMENT_QUALITY',
      detail: 'Identity photo is blurred.',
    });
  });

  it('refuses reasons on approval and incomplete reasons on rejection', () => {
    expect(() =>
      normalizeDecisionReason('approved', {
        category: 'OTHER',
        detail: 'note',
      })
    ).toThrowError(InvalidVerificationReasonError);
    expect(() => normalizeDecisionReason('rejected', undefined)).toThrowError(
      InvalidVerificationReasonError
    );
    expect(() =>
      normalizeDecisionReason('rejected', {
        category: 'OTHER',
        detail: '   ',
      })
    ).toThrowError(InvalidVerificationReasonError);
    expect(() =>
      normalizeDecisionReason('rejected', {
        category: 'UNKNOWN' as 'OTHER',
        detail: 'note',
      })
    ).toThrowError(InvalidVerificationReasonError);
  });

  it('enforces the reason detail bound and category labels', () => {
    expect(VERIFICATION_REJECTION_CATEGORIES).toHaveLength(6);
    expect(Object.keys(VERIFICATION_REJECTION_CATEGORY_LABELS).sort()).toEqual(
      [...VERIFICATION_REJECTION_CATEGORIES].sort()
    );
    expect(() =>
      normalizeDecisionReason('rejected', {
        category: 'OTHER',
        detail: 'x'.repeat(MAX_REJECTION_REASON_DETAIL_LENGTH + 1),
      })
    ).toThrowError(InvalidVerificationReasonError);
  });
});
