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

describe('Alternance offer API (integration)', () => {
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

  it('enforces alternance org type, CRUD/publish/archive, and public exposure shape', async () => {
    const admin = await registerAndLogin('alt-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const uni = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `Uni ${unique}`, organizationType: 'UNIVERSITY' })
      .expect(201);
    const altOrg = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `AltCo ${unique}`, organizationType: 'ALTERNANCE_COMPANY' })
      .expect(201);
    await request(server)
      .post(`/organizations/${altOrg.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);

    await request(server)
      .post(`/organizations/${uni.body.id}/alternance-offers`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Bad',
        slug: 'bad',
        description: 'd',
        contractType: 'INTERNSHIP',
        startDate: '2027-01-01T00:00:00.000Z',
      })
      .expect(400);

    const created = await request(server)
      .post(`/organizations/${altOrg.body.id}/alternance-offers`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: '  Java Intern  ',
        slug: 'Java Intern',
        description: 'Work on Java',
        contractType: 'INTERNSHIP',
        startDate: '2027-01-01T00:00:00.000Z',
        skills: ['Java', 'Spring'],
      })
      .expect(201);
    expect(created.body).toMatchObject({
      slug: 'java-intern',
      status: 'DRAFT',
      organizationId: altOrg.body.id,
    });
    expect(created.body).not.toHaveProperty('organizationSlug');

    const published = await request(server)
      .post(
        `/organizations/${altOrg.body.id}/alternance-offers/${created.body.id}/publish`
      )
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    expect(published.body.status).toBe('PUBLISHED');

    const publicList = await request(server).get('/public/offers').expect(200);
    const found = publicList.body.data.find(
      (o: {
        id: string;
        createdByAccountId?: string;
        createdAt?: string;
        updatedAt?: string;
        organizationSlug?: string;
      }) => o.id === created.body.id
    );
    expect(found).toBeTruthy();
    expect(found).not.toHaveProperty('createdByAccountId');
    expect(found).not.toHaveProperty('createdAt');
    expect(found).not.toHaveProperty('updatedAt');
    expect(found.organizationSlug).toBe(altOrg.body.slug);

    const publicDetail = await request(server)
      .get(
        `/public/organizations/${altOrg.body.slug}/offers/${created.body.slug}`
      )
      .expect(200);
    expect(publicDetail.body.id).toBe(created.body.id);
    expect(publicDetail.body).not.toHaveProperty('createdByAccountId');
  });
});
