import 'reflect-metadata';
import '../../vitest.setup';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../app.module.js';
import { configureApp } from '../common/configure-app.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  OBJECT_STORAGE,
  type ObjectStoragePort,
} from '../storage/storage-contract.js';

function pngBuffer(width: number, height: number): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 2;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  const len = Buffer.alloc(4);
  len.writeUInt32BE(13, 0);
  const type = Buffer.from('IHDR');
  const crc = Buffer.alloc(4);
  return Buffer.concat([sig, len, type, ihdrData, crc]);
}

describe('Organization invitation/ownership/logo (integration)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let prisma: PrismaService;
  const unique = Date.now().toString(36);
  const password = 'Str0ngPass!';
  const storage: ObjectStoragePort = {
    async put() {},
    async get() {
      return Buffer.from('x');
    },
    async delete() {},
    async presignGet(key, _o, exp) {
      return {
        url: `https://storage.test/${key}?t=${exp}`,
        expiresAt: new Date(Date.now() + exp * 1000),
      };
    },
  };

  async function waitForDb() {
    let i = 0;
    while (!process.env.DATABASE_URL && i < 20) {
      await new Promise((r) => setTimeout(r, 500));
      i++;
    }
    if (!process.env.DATABASE_URL) throw new Error('no db');
  }
  async function registerAndLogin(label: string) {
    const email = `${label}_${unique}@sit.test`;
    const reg = await request(server)
      .post('/auth/register')
      .send({ email, password })
      .expect(201);
    await request(server)
      .get('/confirmation-token/verify')
      .query({ token: reg.body.confirmation.token })
      .expect(200);
    const login = await request(server)
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    return {
      token: login.body.accessToken as string,
      accountId: reg.body.account.id as string,
      email,
    };
  }
  async function makeOrg(token: string, name: string) {
    const res = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${token}`)
      .send({ name })
      .expect(201);
    return res.body;
  }

  beforeAll(async () => {
    await waitForDb();
    const mod: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(storage)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
  });

  it('enforces ownership guard for org members on program management', async () => {
    const platform = await registerAndLogin('own-platform');
    await prisma.account.update({
      where: { id: platform.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await makeOrg(platform.token, `Own Org ${unique}`);
    const member = await registerAndLogin('own-member');
    const outsider = await registerAndLogin('own-outsider');

    await request(server)
      .post(`/organizations/${org.id}/memberships`)
      .set('Authorization', `Bearer ${platform.token}`)
      .send({ accountId: member.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(201);

    const payload = {
      title: 'Owned Program',
      field: 'F',
      level: 'L',
      degree: 'D',
      eligibilityCriteria: 'E',
      teachingLanguage: 'English',
      tuitionFeeAmount: 10,
      tuitionFeeCurrency: 'TND',
      applicationDeadline: '2027-01-01T00:00:00.000Z',
    };
    await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${outsider.token}`)
      .send(payload)
      .expect(403);
    const created = await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${member.token}`)
      .send(payload)
      .expect(201);
    expect(created.body.organizationId).toBe(org.id);
  });

  it('supports invitation create, accept, platform approval, and revocation', async () => {
    const platform = await registerAndLogin('inv-platform');
    await prisma.account.update({
      where: { id: platform.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await makeOrg(platform.token, `Inv Org ${unique}`);
    const invitee = await registerAndLogin('inv-invitee');

    const created = await request(server)
      .post(`/organizations/${org.id}/invitations`)
      .set('Authorization', `Bearer ${platform.token}`)
      .send({ email: invitee.email, role: 'ORGANIZATION_ADMIN' })
      .expect(201);
    expect(created.body.invitation.status).toBe('PENDING');
    expect(created.body.token).toEqual(expect.any(String));

    await request(server)
      .post('/organization-invitations/accept')
      .set('Authorization', `Bearer ${invitee.token}`)
      .send({ token: 'bad' })
      .expect(404);
    const accepted = await request(server)
      .post('/organization-invitations/accept')
      .set('Authorization', `Bearer ${invitee.token}`)
      .send({ token: created.body.token })
      .expect(201);
    expect(accepted.body.status).toBe('ACCEPTED_PENDING_APPROVAL');

    const pending = await prisma.organizationMembership.findUnique({
      where: {
        organizationId_accountId: {
          organizationId: org.id,
          accountId: invitee.accountId,
        },
      },
    });
    expect(pending?.status).toBe('PENDING_PLATFORM_VALIDATION');

    await request(server)
      .post(
        `/organizations/${org.id}/invitations/${created.body.invitation.id}/approve`
      )
      .set('Authorization', `Bearer ${invitee.token}`)
      .expect(403);
    const approved = await request(server)
      .post(
        `/organizations/${org.id}/invitations/${created.body.invitation.id}/approve`
      )
      .set('Authorization', `Bearer ${platform.token}`)
      .expect(201);
    expect(approved.body.status).toBe('APPROVED');

    const active = await prisma.organizationMembership.findUnique({
      where: {
        organizationId_accountId: {
          organizationId: org.id,
          accountId: invitee.accountId,
        },
      },
    });
    expect(active?.status).toBe('ACTIVE');

    // invitee can now manage org as ORG_ADMIN
    await request(server)
      .patch(`/organizations/${org.id}`)
      .set('Authorization', `Bearer ${invitee.token}`)
      .send({ description: 'updated by admin' })
      .expect(200);
  });

  it('validates square logo upload and exposes public logo redirect for published org', async () => {
    const platform = await registerAndLogin('logo-platform');
    await prisma.account.update({
      where: { id: platform.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await makeOrg(platform.token, `Logo Org ${unique}`);

    const notSquare = await request(server)
      .post('/upload')
      .set('Authorization', `Bearer ${platform.token}`)
      .attach('file', pngBuffer(2, 3), {
        filename: 'logo.png',
        contentType: 'image/png',
      })
      .field('purpose', 'ORGANIZATION_LOGO');
    expect(notSquare.status).toBe(400);

    const square = await request(server)
      .post('/upload')
      .set('Authorization', `Bearer ${platform.token}`)
      .attach('file', pngBuffer(2, 2), {
        filename: 'logo.png',
        contentType: 'image/png',
      })
      .field('purpose', 'ORGANIZATION_LOGO')
      .expect(201);

    await request(server)
      .patch(`/organizations/${org.id}`)
      .set('Authorization', `Bearer ${platform.token}`)
      .send({ logoUploadId: square.body.id })
      .expect(200);
    await request(server)
      .post(`/organizations/${org.id}/publish`)
      .set('Authorization', `Bearer ${platform.token}`)
      .expect(201);

    const logo = await request(server)
      .get(`/public/organizations/${org.slug}/logo`)
      .redirects(0);
    expect(logo.status).toBe(302);
    expect(logo.headers.location).toContain('https://storage.test/');
  });

  it('rejects wrong-email accept, revocation blocks use, and records membership audit', async () => {
    const platform = await registerAndLogin('inv2-platform');
    await prisma.account.update({
      where: { id: platform.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await makeOrg(platform.token, `Inv2 Org ${unique}`);
    const invitee = await registerAndLogin('inv2-invitee');
    const wrong = await registerAndLogin('inv2-wrong');

    const created = await request(server)
      .post(`/organizations/${org.id}/invitations`)
      .set('Authorization', `Bearer ${platform.token}`)
      .send({ email: invitee.email, role: 'ORGANIZATION_MEMBER' })
      .expect(201);

    await request(server)
      .post('/organization-invitations/accept')
      .set('Authorization', `Bearer ${wrong.token}`)
      .send({ token: created.body.token })
      .expect(403);

    await request(server)
      .post(
        `/organizations/${org.id}/invitations/${created.body.invitation.id}/revoke`
      )
      .set('Authorization', `Bearer ${platform.token}`)
      .expect(201);

    await request(server)
      .post('/organization-invitations/accept')
      .set('Authorization', `Bearer ${invitee.token}`)
      .send({ token: created.body.token })
      .expect(400);

    const audits = await prisma.organizationMembershipAuditEvent.findMany({
      where: { organizationId: org.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(audits.map((a) => a.transition)).toEqual(
      expect.arrayContaining(['invite_create', 'invite_revoke'])
    );
  });
});
