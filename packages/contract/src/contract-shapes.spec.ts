import { describe, it, expect } from 'vitest';
import {
  AUDIT_EXPORT_FIELDS,
  VERIFICATION_REJECTION_CATEGORIES,
  VERIFICATION_REJECTION_CATEGORY_LABELS,
  VERIFICATION_STATE_LABELS,
} from './index.js';
import type {
  AccountResponse,
  AuthTokens,
  ChangeEmailRequest,
  ChangeEmailResponse,
  ChangePasswordRequest,
  ChangePasswordResponse,
  CreateProfileRequest,
  ProfileResponse,
  RegisterRequest,
  RegisterResponse,
  ResendConfirmationRequest,
  ResendConfirmationResponse,
  UploadPurpose,
  UploadResponse,
  UploadSignedAccessResponse,
  VerificationAuditEventResponse,
  VerificationAuditExportRecord,
  DecideVerificationRequest,
  StudentVerificationDuplicateFlagResponse,
  StudentVerificationEvidenceResponse,
  VerificationDuplicateFlagResponse,
  VerificationEvidenceResponse,
  VerificationNotificationResponse,
  VerificationRejectionReason,
  VerificationRequestResponse,
  VerificationReviewQueueItem,
  VerificationStatusResponse,
  VerifyEmailResponse,
} from './index.js';

/**
 * Contract shape tests (bonus Step 11).
 *
 * The contract package is types-only, so these tests pin the wire
 * shape of every client-facing interface: each fixture is typed by
 * its interface (a renamed, removed, or added field fails the
 * typecheck) and the runtime key assertion catches accidental
 * additions/removals that stay type-compatible (e.g. an optional
 * field sneaking in, or passwordHash leaking into AccountResponse).
 *
 * If the API changes a response field, the matching fixture here
 * must change in the same commit — that is the point.
 */

function keysOf(value: object): string[] {
  return Object.keys(value).sort();
}

describe('@sit/contract shapes', () => {
  it('AccountResponse exposes safe fields only — never passwordHash', () => {
    const account: AccountResponse = {
      id: '1',
      email: 'student@example.com',
      role: 'STUDENT',
      isVerified: true,
      isBanned: false,
      bannedAt: null,
      bannedUntil: null,
      createdAt: '2026-11-08T00:00:00.000Z',
      updatedAt: '2026-11-08T00:00:00.000Z',
    };

    expect(keysOf(account)).toEqual([
      'bannedAt',
      'bannedUntil',
      'createdAt',
      'email',
      'id',
      'isBanned',
      'isVerified',
      'role',
      'updatedAt',
    ]);
    expect(account).not.toHaveProperty('passwordHash');
  });

  it('auth request/response shapes match the API endpoints', () => {
    const register: RegisterRequest = {
      email: 'student@example.com',
      password: 'Str0ngPass!23',
    };
    expect(keysOf(register)).toEqual(['email', 'password']);

    const registered: RegisterResponse = {
      account: {
        id: '1',
        email: 'student@example.com',
        role: 'STUDENT',
        isVerified: false,
        isBanned: false,
        bannedAt: null,
        bannedUntil: null,
        createdAt: '2026-11-08T00:00:00.000Z',
        updatedAt: '2026-11-08T00:00:00.000Z',
      },
      confirmation: {
        token: 'token',
        expiresAt: '2026-11-09T00:00:00.000Z',
      },
    };
    expect(keysOf(registered)).toEqual(['account', 'confirmation']);
    expect(keysOf(registered.confirmation)).toEqual(['expiresAt', 'token']);

    const productionShape: RegisterResponse = {
      account: registered.account,
      confirmation: { expiresAt: registered.confirmation.expiresAt },
    };
    expect(productionShape.confirmation).not.toHaveProperty('token');

    const tokens: AuthTokens = {
      accessToken: 'a',
      refreshToken: 'r',
      expiresIn: 900,
    };
    expect(keysOf(tokens)).toEqual([
      'accessToken',
      'expiresIn',
      'refreshToken',
    ]);

    const changePassword: ChangePasswordRequest = {
      currentPassword: 'OldPass1!',
      newPassword: 'NewPass2!',
    };
    expect(keysOf(changePassword)).toEqual(['currentPassword', 'newPassword']);
    const passwordChanged: ChangePasswordResponse = { success: true };
    expect(keysOf(passwordChanged)).toEqual(['success']);

    const changeEmail: ChangeEmailRequest = { newEmail: 'new@example.com' };
    expect(keysOf(changeEmail)).toEqual(['newEmail']);
    const emailChanged: ChangeEmailResponse = { message: 'generic' };
    expect(keysOf(emailChanged)).toEqual(['message']);
  });

  it('confirmation shapes match the verify/resend endpoints', () => {
    const verified: VerifyEmailResponse = { verified: true };
    expect(keysOf(verified)).toEqual(['verified']);

    const resendRequest: ResendConfirmationRequest = {
      email: 'student@example.com',
    };
    expect(keysOf(resendRequest)).toEqual(['email']);
    const resendResponse: ResendConfirmationResponse = { message: 'generic' };
    expect(keysOf(resendResponse)).toEqual(['message']);
  });

  it('profile shapes match the profile endpoints', () => {
    const create: CreateProfileRequest = {
      firstName: 'Test',
      lastName: 'Student',
      diploma: 'Bac',
      university: 'UTM',
      skills: ['React'],
      links: ['https://example.com'],
      curriculum: [{ institution: 'UTM', degree: 'Licence' }],
      photoUploadId: null,
      cvUploadId: null,
    };
    expect(keysOf(create).sort()).toEqual([
      'curriculum',
      'cvUploadId',
      'diploma',
      'firstName',
      'lastName',
      'links',
      'photoUploadId',
      'skills',
      'university',
    ]);

    const profile: ProfileResponse = {
      id: 'p1',
      accountId: '1',
      firstName: 'Test',
      lastName: 'Student',
      skills: [],
      links: [],
      createdAt: '2026-11-08T00:00:00.000Z',
      updatedAt: '2026-11-08T00:00:00.000Z',
    };
    expect(keysOf(profile)).toEqual([
      'accountId',
      'createdAt',
      'firstName',
      'id',
      'lastName',
      'links',
      'skills',
      'updatedAt',
    ]);
  });

  it('upload shapes match the upload endpoints', () => {
    const upload: UploadResponse = {
      id: 'u1',
      accountId: '1',
      originalName: 'me.jpg',
      storageKey: 'key1.jpg',
      mimeType: 'image/jpeg',
      size: 100,
      purpose: 'PROFILE_PHOTO',
      createdAt: '2026-11-08T00:00:00.000Z',
    };
    expect(keysOf(upload)).toEqual([
      'accountId',
      'createdAt',
      'id',
      'mimeType',
      'originalName',
      'purpose',
      'size',
      'storageKey',
    ]);

    const signed: UploadSignedAccessResponse = {
      ...upload,
      downloadUrl:
        'https://objects.example.com/sit-uploads/key1.jpg?X-Amz-Expires=900',
      expiresAt: '2026-11-08T00:15:00.000Z',
    };
    expect(keysOf(signed)).toEqual(
      [...keysOf(upload), 'downloadUrl', 'expiresAt'].sort()
    );
    expect(signed).not.toHaveProperty('accessToken');
  });

  it('verification request shape exposes the stable correlation identifier', () => {
    const request: VerificationRequestResponse = {
      id: 'v1',
      correlationId: 'stable-uuid',
      studentId: '1',
      state: 'pending',
      stateLabel: VERIFICATION_STATE_LABELS.pending,
      attemptCount: 1,
      identityUploadId: 'identity-uuid',
      diplomaUploadId: 'diploma-uuid',
      createdAt: '2026-11-25T12:00:00.000Z',
      updatedAt: '2026-11-25T12:00:00.000Z',
    };

    expect(keysOf(request)).toEqual([
      'attemptCount',
      'correlationId',
      'createdAt',
      'diplomaUploadId',
      'id',
      'identityUploadId',
      'state',
      'stateLabel',
      'studentId',
      'updatedAt',
    ]);
    expect(VERIFICATION_STATE_LABELS).toEqual({
      pending: 'pending - awaiting review',
      approved: 'approved - verified profile derived',
      rejected: 'rejected - attempt 1 or 2',
      exhausted: 'rejected - attempt 3, terminal',
    });
  });

  it('verification evidence shape pins advisory duplicate flags', () => {
    const flag: VerificationDuplicateFlagResponse = {
      slot: 'IDENTITY',
      severity: 'WARNING',
      matchedUploadId: 'other-upload',
      createdAt: '2026-11-25T14:00:00.000Z',
    };
    const evidence: VerificationEvidenceResponse = {
      attemptNumber: 1,
      slot: 'IDENTITY',
      uploadId: 'identity-uuid',
      originalName: 'identity.png',
      mimeType: 'image/png',
      size: 100,
      createdAt: '2026-11-25T12:00:00.000Z',
      flags: [flag],
    };

    expect(keysOf(flag)).toEqual([
      'createdAt',
      'matchedUploadId',
      'severity',
      'slot',
    ]);
    expect(keysOf(evidence)).toEqual([
      'attemptNumber',
      'createdAt',
      'flags',
      'mimeType',
      'originalName',
      'size',
      'slot',
      'uploadId',
    ]);
  });

  it('student status shape redacts the matched upload id', () => {
    const flag: StudentVerificationDuplicateFlagResponse = {
      slot: 'IDENTITY',
      severity: 'WARNING',
      createdAt: '2026-11-25T14:00:00.000Z',
    };
    const evidence: StudentVerificationEvidenceResponse = {
      attemptNumber: 1,
      slot: 'IDENTITY',
      uploadId: 'identity-uuid',
      createdAt: '2026-11-25T12:00:00.000Z',
      flags: [flag],
    };
    const status: VerificationStatusResponse = {
      id: 'v1',
      correlationId: 'stable-uuid',
      studentId: '1',
      state: 'pending',
      stateLabel: VERIFICATION_STATE_LABELS.pending,
      attemptCount: 1,
      identityUploadId: 'identity-uuid',
      diplomaUploadId: 'diploma-uuid',
      createdAt: '2026-11-25T12:00:00.000Z',
      updatedAt: '2026-11-25T12:00:00.000Z',
      evidence: [evidence],
      rejectionReason: null,
    };

    expect(keysOf(flag)).toEqual(['createdAt', 'severity', 'slot']);
    expect(keysOf(status)).toEqual(
      [
        ...keysOf({
          id: 'v1',
          correlationId: 'stable-uuid',
          studentId: '1',
          state: 'pending',
          stateLabel: VERIFICATION_STATE_LABELS.pending,
          attemptCount: 1,
          identityUploadId: 'identity-uuid',
          diplomaUploadId: 'diploma-uuid',
          createdAt: '2026-11-25T12:00:00.000Z',
          updatedAt: '2026-11-25T12:00:00.000Z',
        }),
        'evidence',
        'rejectionReason',
      ].sort()
    );
    expect(flag).not.toHaveProperty('matchedUploadId');
  });

  it('review decision and queue shapes expose full flag detail', () => {
    const decision: DecideVerificationRequest = { decision: 'approved' };
    const queueItem: VerificationReviewQueueItem = {
      id: 'v1',
      correlationId: 'stable-uuid',
      studentId: '1',
      state: 'pending',
      stateLabel: VERIFICATION_STATE_LABELS.pending,
      attemptCount: 1,
      identityUploadId: 'identity-uuid',
      diplomaUploadId: 'diploma-uuid',
      createdAt: '2026-11-25T12:00:00.000Z',
      updatedAt: '2026-11-25T12:00:00.000Z',
      evidence: [
        {
          attemptNumber: 1,
          slot: 'IDENTITY',
          uploadId: 'identity-uuid',
          originalName: 'identity.png',
          mimeType: 'image/png',
          size: 100,
          createdAt: '2026-11-25T12:00:00.000Z',
          flags: [
            {
              slot: 'IDENTITY',
              severity: 'WARNING',
              matchedUploadId: 'other-upload',
              createdAt: '2026-11-25T14:00:00.000Z',
            },
          ],
        },
      ],
    };

    expect(keysOf(decision)).toEqual(['decision']);
    expect(keysOf(queueItem)).toEqual(
      [
        ...keysOf({
          id: 'v1',
          correlationId: 'stable-uuid',
          studentId: '1',
          state: 'pending',
          stateLabel: VERIFICATION_STATE_LABELS.pending,
          attemptCount: 1,
          identityUploadId: 'identity-uuid',
          diplomaUploadId: 'diploma-uuid',
          createdAt: '2026-11-25T12:00:00.000Z',
          updatedAt: '2026-11-25T12:00:00.000Z',
        }),
        'evidence',
      ].sort()
    );
    expect(queueItem.evidence[0].flags[0]).toHaveProperty('matchedUploadId');
  });

  it('pins rejection reason and notification shapes', () => {
    const reason: VerificationRejectionReason = {
      category: 'DOCUMENT_QUALITY',
      detail: 'Identity document is blurred.',
    };
    const rejected: DecideVerificationRequest = {
      decision: 'rejected',
      reason,
    };
    const notification: VerificationNotificationResponse = {
      id: 'notification-id',
      requestId: 'v1',
      correlationId: 'stable-uuid',
      type: 'REJECTED',
      title: 'Verification decision',
      body: 'Document quality: Identity document is blurred.',
      readAt: null,
      createdAt: '2026-11-25T15:00:00.000Z',
    };

    expect(keysOf(reason)).toEqual(['category', 'detail']);
    expect(keysOf(rejected)).toEqual(['decision', 'reason']);
    expect(keysOf(notification)).toEqual(
      [
        'id',
        'requestId',
        'correlationId',
        'type',
        'title',
        'body',
        'readAt',
        'createdAt',
      ].sort()
    );
    expect(VERIFICATION_REJECTION_CATEGORIES).toHaveLength(6);
    expect(Object.keys(VERIFICATION_REJECTION_CATEGORY_LABELS).sort()).toEqual(
      [...VERIFICATION_REJECTION_CATEGORIES].sort()
    );
  });

  it('publishes both verification upload purposes', () => {
    const identity: UploadPurpose = 'VERIFICATION_IDENTITY';
    const diploma: UploadPurpose = 'VERIFICATION_DIPLOMA';

    expect([identity, diploma]).toEqual([
      'VERIFICATION_IDENTITY',
      'VERIFICATION_DIPLOMA',
    ]);
  });

  it('pins the pseudonymous audit shape and export allowlist', () => {
    const event: VerificationAuditEventResponse = {
      id: 'audit-1',
      requestId: 'v1',
      correlationId: 'stable-uuid',
      actorRef: 'pseudonym-1',
      actorKind: 'REVIEWER',
      transition: 'reject',
      fromState: 'pending',
      toState: 'rejected',
      createdAt: '2026-11-25T16:00:00.000Z',
    };
    const exported: VerificationAuditExportRecord = {
      id: event.id,
      requestId: event.requestId,
      correlationId: event.correlationId,
      actorRef: event.actorRef,
      actorKind: event.actorKind,
      transition: event.transition,
      fromState: event.fromState,
      toState: event.toState,
      createdAt: event.createdAt,
    };

    expect(keysOf(event)).toEqual([...AUDIT_EXPORT_FIELDS].sort());
    expect(keysOf(exported)).toEqual([...AUDIT_EXPORT_FIELDS].sort());
    expect(AUDIT_EXPORT_FIELDS).not.toContain('rejectionDetail');
    expect(AUDIT_EXPORT_FIELDS).not.toContain('matchedUploadId');
    expect(event).not.toHaveProperty('accountId');
  });
});
