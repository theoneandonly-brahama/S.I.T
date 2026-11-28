import 'reflect-metadata';
import '../../vitest.setup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

describe('Scholarship API (integration)', () => {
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
    async presignGet(key, _o, exp) {
      return {
        url: `https://storage.test/${key}`,
        expiresAt: new Date(Date.now() + exp * 1000),
      };
    },
  };
  async function waitForDatabaseUrl() {
    let r = 0;
    while (!process.env.DATABASE_URL && r < 20) {
      await new Promise((x) => setTimeout(x, 500));
      r++;
    }
    if (!process.env.DATABASE_URL) throw new Error('no DATABASE_URL');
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
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
  });

  it('validates external boundary, manages lifecycle, and hides internal fields publicly', async () => {
    const admin = await registerAndLogin('sch-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    await request(server)
      .post('/scholarships')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Bad Ext',
        slug: 'bad-ext',
        description: 'd',
        eligibilityCriteria: 'e',
        isExternal: true,
      })
      .expect(400);
    await request(server)
      .post('/scholarships')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Bad Int',
        slug: 'bad-int',
        description: 'd',
        eligibilityCriteria: 'e',
        isExternal: false,
        externalUrl: 'https://example.com',
      })
      .expect(400);

    const created = await request(server)
      .post('/scholarships')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Grant',
        slug: `grant-${unique}`,
        description: 'd',
        eligibilityCriteria: 'e',
        isExternal: true,
        externalUrl: 'https://example.com/grant',
      })
      .expect(201);
    expect(created.body.isExternal).toBe(true);

    await request(server)
      .post(`/scholarships/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    const pub = await request(server)
      .get(`/public/scholarships/${created.body.slug}`)
      .expect(200);
    expect(pub.body).not.toHaveProperty('createdByAccountId');
    expect(pub.body).not.toHaveProperty('createdAt');
    expect(pub.body.externalUrl).toBe('https://example.com/grant');

    // org-scoped management path
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `SchOrg ${unique}` })
      .expect(201);
    const memberReg = await request(server)
      .post('/auth/register')
      .send({ email: `sch-member_${unique}@sit.test`, password })
      .expect(201);
    await request(server)
      .get('/confirmation-token/verify')
      .query({ token: memberReg.body.confirmation.token })
      .expect(200);
    const memberLogin = await request(server)
      .post('/auth/login')
      .send({ email: `sch-member_${unique}@sit.test`, password })
      .expect(200);
    await prisma.organizationMembership.create({
      data: {
        organizationId: org.body.id,
        accountId: memberReg.body.account.id,
        role: 'ORGANIZATION_ADMIN',
        status: 'ACTIVE',
        createdByAccountId: admin.accountId,
      },
    });
    const orgScoped = await request(server)
      .post(`/organizations/${org.body.id}/scholarships`)
      .set('Authorization', `Bearer ${memberLogin.body.accessToken}`)
      .send({
        title: 'Org Grant',
        slug: `org-grant-${unique}`,
        description: 'd',
        eligibilityCriteria: 'e',
        isExternal: false,
      })
      .expect(201);
    expect(orgScoped.body.organizationId).toBe(org.body.id);
    await request(server)
      .post(
        `/organizations/${org.body.id}/scholarships/${orgScoped.body.id}/publish`
      )
      .set('Authorization', `Bearer ${memberLogin.body.accessToken}`)
      .expect(201);
  });
});
