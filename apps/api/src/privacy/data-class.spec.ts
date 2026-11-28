import { describe, expect, it } from 'vitest';
import {
  RESTRICTED_FIELDS,
  dataClassOfField,
  isLogForbiddenField,
  isRestrictedField,
} from './data-class.js';

describe('field data classes', () => {
  it('classifies identity, secret and cross-account fields as restricted', () => {
    for (const field of [
      'passwordHash',
      'refreshTokenHash',
      'tokenHash',
      'accessToken',
      'refreshToken',
      'checksum',
      'matchedUploadId',
      'rejectionDetail',
      'detail',
      'body',
    ]) {
      expect(isRestrictedField(field)).toBe(true);
      expect(dataClassOfField(field)).toBe('RESTRICTED');
    }
  });

  it('classifies role-scoped fields as confidential', () => {
    for (const field of ['email', 'studentId', 'originalName', 'storageKey']) {
      expect(dataClassOfField(field)).toBe('CONFIDENTIAL');
      expect(isRestrictedField(field)).toBe(false);
      expect(isLogForbiddenField(field)).toBe(true);
    }
  });

  it('classifies catalogue identifiers as public and unlisted fields internal', () => {
    expect(dataClassOfField('programId')).toBe('PUBLIC');
    expect(dataClassOfField('id')).toBe('INTERNAL');
    expect(dataClassOfField('correlationId')).toBe('INTERNAL');
    expect(RESTRICTED_FIELDS).toContain('passwordHash');
  });
});
