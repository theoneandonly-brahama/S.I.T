// Layer 2 integration test for the Release 2 verification journey.
// Boots the real Nest module graph against a PostgreSQL container, applies
// every migration, and drives submit -> review -> decision -> notification ->
// status through HTTP. Object storage is the only replaced port: the upload
// pipeline and verification logic remain real, so the suite needs no live
// SILO instance.

import 'reflect-metadata';
import '../../vitest.setup'; // Testcontainers + Prisma setup
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../app.module.js';
import { configureApp } from '../common/configure-app.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import {
  OBJECT_STORAGE,
  type ObjectStoragePort,
} from '../storage/storage-contract.js';

describe('Verification journey (integration, real PostgreSQL)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let prisma: PrismaService;
  let audit: AuditService;

  const unique = Date.now().toString(36);
  const password = 'Str0ngPass!';
  const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');

  const objects = new Map<string, Buffer>();
  const storage: ObjectStoragePort = {
    async put(key, body) {
      objects.set(key, Buffer.from(body));
    },
    async get(key) {
      const body = objects.get(key);
      if (!body) {
        throw new Error(`Missing stored object ${key}`);
      }
      return body;
    },
    async delete(key) {
      objects.delete(key);
    },
    async presignGet(key, _options, expiresInSeconds) {
      return {
        url: `https://storage.test/${key}?X-Amz-Expires=${expiresInSeconds}`,
        expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
      };
    },
  };

  function png(label: string): Buffer {
    return Buffer.concat([pngSignature, Buffer.from(`-${label}`, 'utf8')]);
  }

  function pdf(label: string): Buffer {
    return Buffer.from(`%PDF-1.4\n${label}\n`, 'utf8');
  }

  async function waitForDatabaseUrl(): Promise<void> {
    let retries = 0;
    while (!process.env.DATABASE_URL && retries < 20) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      retries++;
    }
    if (!process.env.DATABASE_URL) {
      throw new Error('Testcontainers did not publish DATABASE_URL.');
    }
  }

  /** Registers, confirms and logs in a fresh account. */
  async function registerAndLogin(label: string) {
    const email = `${label}_${unique}@sit.test`;
    const registration = await request(server)
      .post('/auth/register')
      .send({ email, password })
      .expect(201);

    await request(server)
      .get('/confirmation-token/verify')
      .query({ token: registration.body.confirmation.token })
      .expect(200);

    const login = await request(server)
      .post('/auth/login')
      .send({ email, password })
      .expect(200);

    return {
      token: login.body.accessToken as string,
      accountId: registration.body.account.id as string,
    };
  }

  async function promote(accountId: string): Promise<void> {
    await prisma.account.update({
      where: { id: accountId },
      data: { role: 'SUB_ADMINISTRATOR' },
    });
  }

  async function uploadEvidence(
    token: string,
    purpose: 'VERIFICATION_IDENTITY' | 'VERIFICATION_DIPLOMA',
    filename: string,
    body: Buffer
  ): Promise<string> {
    const res = await request(server)
      .post('/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('purpose', purpose)
      .attach('file', body, { filename, contentType: thisContentType(body) })
      .expect(201);
    return res.body.id as string;
  }

  function thisContentType(body: Buffer): string {
    return body.subarray(0, 4).toString('ascii') === '%PDF'
      ? 'application/pdf'
      : 'image/png';
  }

  async function uploadGeneral(token: string): Promise<string> {
    const res = await request(server)
      .post('/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('purpose', 'GENERAL')
      .attach('file', png('general'), {
        filename: 'general.png',
        contentType: 'image/png',
      })
      .expect(201);
    return res.body.id as string;
  }

  async function createRequest(token: string, label: string) {
    const identityUploadId = await uploadEvidence(
      token,
      'VERIFICATION_IDENTITY',
      `${label}-identity.png`,
      png(label)
    );
    const diplomaUploadId = await uploadEvidence(
      token,
      'VERIFICATION_DIPLOMA',
      `${label}-diploma.pdf`,
      pdf(label)
    );
    const res = await request(server)
      .post('/verification/requests')
      .set('Authorization', `Bearer ${token}`)
      .send({ identityUploadId, diplomaUploadId })
      .expect(201);
    return { ...res.body, identityUploadId, diplomaUploadId } as {
      id: string;
      correlationId: string;
      state: string;
      attemptCount: number;
      identityUploadId: string;
      diplomaUploadId: string;
    };
  }

  async function resubmit(token: string, requestId: string, label: string) {
    const identityUploadId = await uploadEvidence(
      token,
      'VERIFICATION_IDENTITY',
      `${label}-identity.png`,
      png(label)
    );
    const diplomaUploadId = await uploadEvidence(
      token,
      'VERIFICATION_DIPLOMA',
      `${label}-diploma.pdf`,
      pdf(label)
    );
    const res = await request(server)
      .post(`/verification/requests/${requestId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ identityUploadId, diplomaUploadId });
    return { response: res, identityUploadId, diplomaUploadId };
  }

  function decide(
    token: string,
    requestId: string,
    decision: 'approved' | 'rejected',
    reason?: { category: string; detail: string }
  ) {
    return request(server)
      .post(`/verification/review/${requestId}/decision`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision, ...(reason ? { reason } : {}) });
  }

  beforeAll(async () => {
    await waitForDatabaseUrl();
    objects.clear();

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(storage)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
    audit = app.get(AuditService);
  }, 120_000);

  afterAll(async () => {
    await app?.close();
  });

  it('restricts review routes to sub-administrators and refuses self-review', async () => {
    const student = await registerAndLogin('role_student');
    const reviewer = await registerAndLogin('role_reviewer');
    await promote(reviewer.accountId);
    const created = await createRequest(student.token, 'role-case');

    await request(server)
      .get('/verification/review/queue')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(403);
    await decide(student.token, created.id, 'approved').expect(403);

    const queue = await request(server)
      .get('/verification/review/queue')
      .set('Authorization', `Bearer ${reviewer.token}`)
      .expect(200);
    expect(
      queue.body.some((item: { id: string }) => item.id === created.id)
    ).toBe(true);

    // A role change alone must not bypass the independent self-review guard.
    await promote(student.accountId);
    await decide(student.token, created.id, 'approved').expect(403);
  });

  it('serves evidence content only to a non-owner reviewer while pending', async () => {
    const student = await registerAndLogin('content_student');
    const reviewer = await registerAndLogin('content_reviewer');
    await promote(reviewer.accountId);
    const created = await createRequest(student.token, 'content-case');
    const path = `/verification/review/${created.id}/evidence/${created.identityUploadId}/content`;

    await request(server)
      .get(path)
      .set('Authorization', `Bearer ${student.token}`)
      .expect(403);

    const access = await request(server)
      .get(path)
      .set('Authorization', `Bearer ${reviewer.token}`)
      .expect(200);
    expect(access.body.id).toBe(created.identityUploadId);
    expect(access.body.downloadUrl).toMatch(/^https:\/\/storage\.test\//);
    expect(access.body).not.toHaveProperty('passwordHash');

    const unrelatedUploadId = await uploadGeneral(reviewer.token);
    await request(server)
      .get(
        `/verification/review/${created.id}/evidence/${unrelatedUploadId}/content`
      )
      .set('Authorization', `Bearer ${reviewer.token}`)
      .expect(404);

    // Role promotion alone must not bypass the independent self-review guard.
    await promote(student.accountId);
    await request(server)
      .get(path)
      .set('Authorization', `Bearer ${student.token}`)
      .expect(403);

    await decide(reviewer.token, created.id, 'approved').expect(201);
    await request(server)
      .get(path)
      .set('Authorization', `Bearer ${reviewer.token}`)
      .expect(409);
  });

  it('refuses a second create for the same student', async () => {
    const student = await registerAndLogin('duplicate_create_student');
    await createRequest(student.token, 'duplicate-create');

    const identityUploadId = await uploadEvidence(
      student.token,
      'VERIFICATION_IDENTITY',
      'duplicate-create-again-identity.png',
      png('duplicate-create-again')
    );
    const diplomaUploadId = await uploadEvidence(
      student.token,
      'VERIFICATION_DIPLOMA',
      'duplicate-create-again-diploma.pdf',
      pdf('duplicate-create-again')
    );

    await request(server)
      .post('/verification/requests')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ identityUploadId, diplomaUploadId })
      .expect(409);

    const rows = await prisma.verificationRequest.findMany({
      where: { studentId: student.accountId },
      select: { id: true },
    });
    expect(rows).toHaveLength(1);
  });

  it('runs submit, reject, resubmit, approve, status and notification as one journey', async () => {
    const student = await registerAndLogin('journey_student');
    const reviewer = await registerAndLogin('journey_reviewer');
    await promote(reviewer.accountId);
    const created = await createRequest(student.token, 'journey');

    expect(created.state).toBe('pending');
    expect(created.attemptCount).toBe(1);
    expect(created.correlationId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );

    const rejection = {
      category: 'DOCUMENT_QUALITY',
      detail: 'Identity document is blurred.',
    };
    await decide(reviewer.token, created.id, 'rejected', rejection).expect(201);

    const rejected = await request(server)
      .get('/verification/requests/me/status')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(rejected.body.state).toBe('rejected');
    expect(rejected.body.stateLabel).toBe('rejected - attempt 1 or 2');
    expect(rejected.body.rejectionReason).toEqual(rejection);
    expect(rejected.body.evidence).toHaveLength(2);
    for (const entry of rejected.body.evidence) {
      for (const flag of entry.flags) {
        expect(flag).not.toHaveProperty('matchedUploadId');
      }
    }

    const rejectedNotes = await request(server)
      .get('/verification/notifications/me')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(rejectedNotes.body).toHaveLength(1);
    expect(rejectedNotes.body[0].type).toBe('REJECTED');
    expect(rejectedNotes.body[0].body).toContain('Document quality');
    expect(rejectedNotes.body[0].body).toContain(rejection.detail);

    const second = await resubmit(student.token, created.id, 'journey-2');
    expect(second.response.status).toBe(201);
    expect(second.response.body.state).toBe('pending');
    expect(second.response.body.attemptCount).toBe(2);
    expect(second.response.body.correlationId).toBe(created.correlationId);
    expect(second.response.body.rejectionReason).toBeUndefined();

    await decide(reviewer.token, created.id, 'approved').expect(201);

    const approved = await request(server)
      .get('/verification/requests/me/status')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(approved.body.state).toBe('approved');
    expect(approved.body.stateLabel).toBe(
      'approved - verified profile derived'
    );
    expect(approved.body.attemptCount).toBe(2);
    expect(approved.body.rejectionReason).toBeNull();

    const notes = await request(server)
      .get('/verification/notifications/me')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(
      notes.body.map((note: { type: string }) => note.type).sort()
    ).toEqual(['APPROVED', 'REJECTED']);

    const rows = await prisma.verificationAuditEvent.findMany({
      where: { correlationId: created.correlationId },
      orderBy: { createdAt: 'asc' },
    });
    expect(rows.map((row) => row.transition)).toEqual([
      'submit',
      'reject',
      'submit',
      'approve',
    ]);
    expect(rows.map((row) => row.fromState)).toEqual([
      'no_request',
      'pending',
      'rejected',
      'pending',
    ]);
    expect(rows.map((row) => row.actorKind)).toEqual([
      'STUDENT',
      'REVIEWER',
      'STUDENT',
      'REVIEWER',
    ]);
    for (const row of rows) {
      expect(row).not.toHaveProperty('rejectionDetail');
      expect(row).not.toHaveProperty('accountId');
    }

    const exported = await audit.exportForCorrelation(created.correlationId);
    expect(exported).toHaveLength(4);
    expect(exported[0]).not.toHaveProperty('rejectionDetail');
    expect(exported[0]).not.toHaveProperty('accountId');
  });

  it('refuses a fourth submission after the third attempt reaches exhausted', async () => {
    const student = await registerAndLogin('attempt_student');
    const reviewer = await registerAndLogin('attempt_reviewer');
    await promote(reviewer.accountId);
    const created = await createRequest(student.token, 'attempt-1');

    await decide(reviewer.token, created.id, 'rejected', {
      category: 'EVIDENCE_INCOMPLETE',
      detail: 'Diploma is missing its issue date.',
    }).expect(201);
    const second = await resubmit(student.token, created.id, 'attempt-2');
    expect(second.response.status).toBe(201);
    expect(second.response.body.state).toBe('pending');
    await decide(reviewer.token, created.id, 'rejected', {
      category: 'DOCUMENT_MISMATCH',
      detail: 'Name differs between documents.',
    }).expect(201);
    const third = await resubmit(student.token, created.id, 'attempt-3');
    expect(third.response.status).toBe(201);
    expect(third.response.body.state).toBe('exhausted');
    expect(third.response.body.attemptCount).toBe(3);
    expect(third.response.body.stateLabel).toBe(
      'rejected - attempt 3, terminal'
    );

    const fourth = await resubmit(student.token, created.id, 'attempt-4');
    expect(fourth.response.status).toBe(409);
    const status = await request(server)
      .get('/verification/requests/me/status')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(status.body.attemptCount).toBe(3);
    expect(status.body.identityUploadId).toBe(third.identityUploadId);
  });

  it('lets only one concurrent decision win', async () => {
    const student = await registerAndLogin('race_student');
    const reviewer = await registerAndLogin('race_reviewer');
    await promote(reviewer.accountId);
    const created = await createRequest(student.token, 'race');

    const results = await Promise.all([
      decide(reviewer.token, created.id, 'approved'),
      decide(reviewer.token, created.id, 'rejected', {
        category: 'OTHER',
        detail: 'Concurrent rejection.',
      }),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);

    const status = await request(server)
      .get('/verification/requests/me/status')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(['approved', 'rejected']).toContain(status.body.state);

    const notes = await request(server)
      .get('/verification/notifications/me')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(notes.body).toHaveLength(1);

    const rows = await prisma.verificationAuditEvent.findMany({
      where: { correlationId: created.correlationId },
    });
    expect(rows).toHaveLength(2);
  });

  it('shows matched upload ids to reviewers but never to students', async () => {
    const first = await registerAndLogin('dup_first');
    const second = await registerAndLogin('dup_second');
    const reviewer = await registerAndLogin('dup_reviewer');
    await promote(reviewer.accountId);

    const sharedIdentity = png('shared-identity');
    const firstIdentity = await uploadEvidence(
      first.token,
      'VERIFICATION_IDENTITY',
      'first-identity.png',
      sharedIdentity
    );
    const firstDiploma = await uploadEvidence(
      first.token,
      'VERIFICATION_DIPLOMA',
      'first-diploma.pdf',
      pdf('first-diploma')
    );
    await request(server)
      .post('/verification/requests')
      .set('Authorization', `Bearer ${first.token}`)
      .send({
        identityUploadId: firstIdentity,
        diplomaUploadId: firstDiploma,
      })
      .expect(201);

    const secondIdentity = await uploadEvidence(
      second.token,
      'VERIFICATION_IDENTITY',
      'second-identity.png',
      sharedIdentity
    );
    const secondDiploma = await uploadEvidence(
      second.token,
      'VERIFICATION_DIPLOMA',
      'second-diploma.pdf',
      pdf('second-diploma')
    );
    const secondRequest = await request(server)
      .post('/verification/requests')
      .set('Authorization', `Bearer ${second.token}`)
      .send({
        identityUploadId: secondIdentity,
        diplomaUploadId: secondDiploma,
      })
      .expect(201);

    const studentStatus = await request(server)
      .get('/verification/requests/me/status')
      .set('Authorization', `Bearer ${second.token}`)
      .expect(200);
    const studentFlags = studentStatus.body.evidence.flatMap(
      (entry: { flags: unknown[] }) => entry.flags
    );
    expect(studentFlags).toHaveLength(1);
    for (const flag of studentFlags as Array<Record<string, unknown>>) {
      expect(flag).not.toHaveProperty('matchedUploadId');
    }

    const queue = await request(server)
      .get('/verification/review/queue')
      .set('Authorization', `Bearer ${reviewer.token}`)
      .expect(200);
    const item = queue.body.find(
      (entry: { id: string }) => entry.id === secondRequest.body.id
    );
    expect(item).toBeDefined();
    const reviewerFlags = item.evidence.flatMap(
      (entry: { flags: unknown[] }) => entry.flags
    );
    expect(reviewerFlags).toHaveLength(1);
    expect(
      (reviewerFlags[0] as { matchedUploadId: string }).matchedUploadId
    ).toBe(firstIdentity);
  });
});
