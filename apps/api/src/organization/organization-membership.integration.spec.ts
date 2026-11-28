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

describe('Organization Membership API (integration, real PostgreSQL)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let prisma: PrismaService;

  const unique = Date.now().toString(36);
  const password = 'Str0ngPass!';

  const storage: ObjectStoragePort = {
    async put() {},
    async get() {
      throw new Error('not used');
    },
    async delete() {},
    async presignGet(key, _options, expiresInSeconds) {
      return {
        url: `https://storage.test/${key}`,
        expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
      };
    },
  };

  async function waitForDatabaseUrl(): Promise<void> {
    let retries = 0;
    while (!process.env.DATABASE_URL && retries < 20) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      retries++;
    }
    if (!process.env.DATABASE_URL)
      throw new Error('Testcontainers did not publish DATABASE_URL.');
  }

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

  beforeAll(async () => {
    await waitForDatabaseUrl();
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(storage)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    prisma = app.get(PrismaService);
  }, 120_000);

  afterAll(async () => {
    if (app) await app.close();
  });

  it('allows privileged admin to assign, list, and update memberships', async () => {
    const admin = await registerAndLogin('mem-admin');
    const member = await registerAndLogin('mem-member');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Membership Org' })
      .expect(201);

    const assigned = await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: member.accountId, role: 'ORGANIZATION_ADMIN' })
      .expect(201);

    expect(assigned.body).toMatchObject({
      organizationId: org.body.id,
      accountId: member.accountId,
      role: 'ORGANIZATION_ADMIN',
      status: 'ACTIVE',
      createdByAccountId: admin.accountId,
    });

    const list = await request(server)
      .get(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].id).toBe(assigned.body.id);

    const revoked = await request(server)
      .patch(`/organizations/${org.body.id}/memberships/${assigned.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'REVOKED' })
      .expect(200);
    expect(revoked.body.status).toBe('REVOKED');
  });

  it('enforces authz and validation rules', async () => {
    const admin = await registerAndLogin('mem-authz-admin');
    const student = await registerAndLogin('mem-authz-student');
    const target = await registerAndLogin('mem-authz-target');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Authz Org' })
      .expect(201);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .send({ accountId: target.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(401);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${student.token}`)
      .send({ accountId: target.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(403);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: target.accountId, role: 'BAD_ROLE' })
      .expect(400);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        accountId: target.accountId,
        status: 'PENDING_PLATFORM_VALIDATION',
      })
      .expect(400);
  });

  it('returns 404/409/400 for missing, duplicate, and banned cases', async () => {
    const admin = await registerAndLogin('mem-errors-admin');
    const target = await registerAndLogin('mem-errors-target');
    const banned = await registerAndLogin('mem-errors-banned');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    await prisma.account.update({
      where: { id: banned.accountId },
      data: { isBanned: true },
    });
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Errors Org' })
      .expect(201);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        accountId: '00000000-0000-4000-8000-000000000099',
        role: 'ORGANIZATION_MEMBER',
      })
      .expect(404);

    await request(server)
      .post(`/organizations/00000000-0000-4000-8000-000000000099/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: target.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(404);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: banned.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(400);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: target.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(201);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: target.accountId, role: 'ORGANIZATION_ADMIN' })
      .expect(409);
  });

  it('lists eligible UNIVERSITY_EMPLOYEE accounts excluding active org members', async () => {
    const admin = await registerAndLogin('mem-eligible-admin');
    const eligible = await registerAndLogin('mem-eligible-user');
    const activeMember = await registerAndLogin('mem-eligible-active');
    const student = await registerAndLogin('mem-eligible-student');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    await prisma.account.update({
      where: { id: eligible.accountId },
      data: { role: 'UNIVERSITY_EMPLOYEE' },
    });
    await prisma.account.update({
      where: { id: activeMember.accountId },
      data: { role: 'UNIVERSITY_EMPLOYEE' },
    });
    await prisma.profile
      .create({
        data: {
          accountId: eligible.accountId,
          firstName: 'Eligible',
          lastName: 'User',
        },
      })
      .catch(() => {});
    await prisma.profile
      .create({
        data: {
          accountId: activeMember.accountId,
          firstName: 'Active',
          lastName: 'Member',
        },
      })
      .catch(() => {});

    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Eligible Org' })
      .expect(201);

    await request(server)
      .post(`/organizations/${org.body.id}/memberships`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ accountId: activeMember.accountId, role: 'ORGANIZATION_MEMBER' })
      .expect(201);

    const res = await request(server)
      .get(`/organizations/${org.body.id}/memberships/eligible-accounts`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    const ids = res.body.map((a: { accountId: string }) => a.accountId);
    expect(ids).toContain(eligible.accountId);
    expect(ids).not.toContain(activeMember.accountId);
    expect(ids).not.toContain(student.accountId);
    const eligibleRow = res.body.find(
      (a: { accountId: string }) => a.accountId === eligible.accountId
    );
    expect(eligibleRow).toMatchObject({
      email: expect.any(String),
      firstName: 'Eligible',
      lastName: 'User',
    });
  });
});
