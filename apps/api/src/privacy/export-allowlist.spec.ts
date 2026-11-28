import { describe, expect, it } from 'vitest';
import { RestrictedFieldError } from './data-class.js';
import {
  assertNoRestrictedFields,
  exportAllowlisted,
} from './export-allowlist.js';

describe('exportAllowlisted', () => {
  it('emits only named fields from a wider source row', () => {
    const row = {
      id: 'audit-id',
      correlationId: 'correlation-id',
      actorRef: 'pseudonymous-ref',
      passwordHash: 'secret-hash',
    };

    expect(exportAllowlisted(row, ['id', 'correlationId', 'actorRef'])).toEqual(
      {
        id: 'audit-id',
        correlationId: 'correlation-id',
        actorRef: 'pseudonymous-ref',
      }
    );
  });

  it('allows a confidential field only when it is explicitly named', () => {
    expect(
      exportAllowlisted({ id: 'v1', email: 'student@example.test' }, ['id'])
    ).toEqual({ id: 'v1' });
    expect(
      exportAllowlisted({ id: 'v1', email: 'student@example.test' }, [
        'id',
        'email',
      ])
    ).toEqual({ id: 'v1', email: 'student@example.test' });
  });

  it('refuses a restricted name in the allowlist', () => {
    expect(() =>
      exportAllowlisted({ id: 'v1', passwordHash: 'secret-hash' }, [
        'id',
        'passwordHash',
      ])
    ).toThrow(RestrictedFieldError);
  });

  it('refuses restricted fields nested inside an allowed field', () => {
    expect(() =>
      assertNoRestrictedFields({
        evidence: [{ matchedUploadId: 'other-account-upload' }],
      })
    ).toThrow(RestrictedFieldError);
  });
});
