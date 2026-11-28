import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client.ts';
import {
  formatVerificationDate,
  latestStudentEvidence,
  validateEvidenceSelection,
  verificationErrorMessages,
} from './verification.ts';

describe('verification helpers', () => {
  it('requires two distinct evidence uploads', () => {
    expect(validateEvidenceSelection('a', 'a')).toEqual([
      'The same upload cannot fill both evidence slots.',
    ]);
    expect(validateEvidenceSelection('', '')).toEqual([
      'Select an identity document.',
      'Select a diploma.',
    ]);
    expect(validateEvidenceSelection('a', 'b')).toEqual([]);
  });

  it('normalises API and unknown errors without leaking the raw object', () => {
    expect(
      verificationErrorMessages(new ApiError(409, ['Already decided.']))
    ).toEqual(['Already decided.']);
    expect(verificationErrorMessages(new Error('Network offline'))).toEqual([
      'Network offline',
    ]);
    expect(verificationErrorMessages({ secret: 'do-not-render' })).toEqual([
      'Something went wrong. Please try again.',
    ]);
  });

  it('keeps the latest attempt and stable slot order', () => {
    const rows = [
      {
        attemptNumber: 1,
        slot: 'DIPLOMA' as const,
        uploadId: 'old-diploma',
        createdAt: '2026-01-01T00:00:00.000Z',
        flags: [],
      },
      {
        attemptNumber: 2,
        slot: 'DIPLOMA' as const,
        uploadId: 'new-diploma',
        createdAt: '2026-01-02T00:00:00.000Z',
        flags: [],
      },
      {
        attemptNumber: 2,
        slot: 'IDENTITY' as const,
        uploadId: 'new-identity',
        createdAt: '2026-01-02T00:00:01.000Z',
        flags: [],
      },
    ];
    expect(latestStudentEvidence(rows).map((row) => row.uploadId)).toEqual([
      'new-identity',
      'new-diploma',
    ]);
  });

  it('falls back to the wire value for an unparsable timestamp', () => {
    expect(formatVerificationDate('not-a-date')).toBe('not-a-date');
  });
});
