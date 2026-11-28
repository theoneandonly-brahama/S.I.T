import { describe, expect, it } from 'vitest';
import { REDACTED_VALUE, redactForLog } from './log-redaction.js';

describe('redactForLog', () => {
  it('redacts restricted values recursively without hiding their keys', () => {
    const result = redactForLog({
      id: 'request-id',
      email: 'student@example.test',
      passwordHash: 'secret-hash',
      evidence: [
        {
          checksum: 'content-fingerprint',
          matchedUploadId: 'other-account-upload',
          slot: 'IDENTITY',
        },
      ],
    });

    expect(result).toEqual({
      id: 'request-id',
      email: REDACTED_VALUE,
      passwordHash: REDACTED_VALUE,
      evidence: [
        {
          checksum: REDACTED_VALUE,
          matchedUploadId: REDACTED_VALUE,
          slot: 'IDENTITY',
        },
      ],
    });
  });

  it('omits error stacks and redacts custom restricted properties', () => {
    const error = Object.assign(new Error('bad request'), {
      rejectionDetail: 'private note',
    });

    expect(redactForLog(error)).toEqual({
      name: 'Error',
      message: 'bad request',
      rejectionDetail: REDACTED_VALUE,
    });
  });

  it('stops at circular references', () => {
    const value: Record<string, unknown> = { id: 'v1' };
    value.self = value;

    expect(redactForLog(value)).toEqual({
      id: 'v1',
      self: '[CIRCULAR]',
    });
  });
});
