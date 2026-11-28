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

describe('Program API (integration, real PostgreSQL)', () => {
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

  async function waitForDatabaseUrl() {
    let retries = 0;
    while (!process.env.DATABASE_URL && retries < 20) {
      await new Promise((r) => setTimeout(r, 500));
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

  async function makeOrg(token: string, name: string) {
    const res = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${token}`)
      .send({ name })
      .expect(201);
    return res.body;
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

  it('creates, reads, updates, validates readiness, publishes, archives a program with audit events', async () => {
    const admin = await registerAndLogin('prog-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await makeOrg(admin.token, `Prog Org ${unique}`);

    const created = await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: '  MSc Computer Science  ',
        description: '  Desc  ',
        field: ' Computer Science ',
        level: ' Master ',
        degree: ' MSc ',
        eligibilityCriteria: ' Bachelor degree ',
        teachingLanguage: ' English ',
        defaultLocale: 'fr',
        translations: [
          {
            locale: 'en',
            title: 'MSc CS EN',
            description: 'Desc EN',
            field: 'Computer Science',
            level: 'Master',
            degree: 'MSc',
            eligibilityCriteria: 'Bachelor degree',
          },
        ],
        tuitionFeeAmount: 1200.5,
        tuitionFeeCurrency: 'usd',
        applicationDeadline: '2027-01-01T00:00:00.000Z',
      })
      .expect(201);

    expect(created.body).toMatchObject({
      organizationId: org.id,
      title: 'MSc Computer Science',
      slug: 'msc-computer-science',
      teachingLanguage: 'English',
      defaultLocale: 'fr',
      tuitionFeeAmount: '1200.50',
      tuitionFeeCurrency: 'USD',
      status: 'DRAFT',
      createdByAccountId: admin.accountId,
      publishedAt: null,
    });
    expect(created.body.translations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          locale: 'fr',
          title: 'MSc Computer Science',
        }),
        expect.objectContaining({ locale: 'en', title: 'MSc CS EN' }),
      ])
    );

    const readiness = await request(server)
      .get(
        `/organizations/${org.id}/programs/${created.body.id}/publication-readiness`
      )
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(readiness.body).toEqual({ ready: true, errors: [] });

    const byId = await request(server)
      .get(`/organizations/${org.id}/programs/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(byId.body.id).toBe(created.body.id);

    const updated = await request(server)
      .patch(`/organizations/${org.id}/programs/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'MSc CS',
        tuitionFeeAmount: null,
        tuitionFeeCurrency: null,
      })
      .expect(200);
    expect(updated.body).toMatchObject({
      title: 'MSc CS',
      tuitionFeeAmount: null,
      tuitionFeeCurrency: null,
      status: 'DRAFT',
    });

    const notReady = await request(server)
      .get(
        `/organizations/${org.id}/programs/${created.body.id}/publication-readiness`
      )
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(notReady.body.ready).toBe(false);
    expect(notReady.body.errors).toEqual(
      expect.arrayContaining([
        'tuitionFeeAmount is required.',
        'tuitionFeeCurrency is required.',
      ])
    );

    await request(server)
      .post(`/organizations/${org.id}/programs/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(400);

    const fixed = await request(server)
      .patch(`/organizations/${org.id}/programs/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ tuitionFeeAmount: 100, tuitionFeeCurrency: 'TND' })
      .expect(200);
    expect(fixed.body.tuitionFeeAmount).toBe('100.00');

    const published = await request(server)
      .post(`/organizations/${org.id}/programs/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    expect(published.body.status).toBe('PUBLISHED');
    expect(published.body.publishedAt).toEqual(expect.any(String));

    const archived = await request(server)
      .post(`/organizations/${org.id}/programs/${created.body.id}/archive`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    expect(archived.body.status).toBe('ARCHIVED');

    const audits = await prisma.programAuditEvent.findMany({
      where: { programId: created.body.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(audits.map((a) => a.transition)).toEqual([
      'create',
      'update',
      'update',
      'publish',
      'archive',
    ]);
  });

  it('enforces auth/role and org scoping', async () => {
    const admin = await registerAndLogin('prog-scope-admin');
    const student = await registerAndLogin('prog-scope-student');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const orgA = await makeOrg(admin.token, `Prog Scope A ${unique}`);
    const orgB = await makeOrg(admin.token, `Prog Scope B ${unique}`);

    const payload = {
      title: 'Scoped',
      field: 'F',
      level: 'L',
      degree: 'D',
      eligibilityCriteria: 'E',
      teachingLanguage: 'English',
      applicationDeadline: '2027-01-01T00:00:00.000Z',
    };
    await request(server)
      .post(`/organizations/${orgA.id}/programs`)
      .send(payload)
      .expect(401);
    await request(server)
      .post(`/organizations/${orgA.id}/programs`)
      .set('Authorization', `Bearer ${student.token}`)
      .send(payload)
      .expect(403);

    const created = await request(server)
      .post(`/organizations/${orgA.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send(payload)
      .expect(201);
    await request(server)
      .get(`/organizations/${orgB.id}/programs/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(404);
  });

  it('rejects invalid body, duplicate slug per org, and missing org/program', async () => {
    const admin = await registerAndLogin('prog-val-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'PLATFORM_STAFF' },
    });
    const org = await makeOrg(admin.token, `Prog Val Org ${unique}`);
    const org2 = await makeOrg(admin.token, `Prog Val Org2 ${unique}`);
    const base = {
      title: 'Data Science',
      field: 'CS',
      level: 'Master',
      degree: 'MSc',
      eligibilityCriteria: 'Bachelor',
      teachingLanguage: 'English',
      applicationDeadline: '2027-01-01T00:00:00.000Z',
    };

    await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ ...base, title: '' })
      .expect(400);
    await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send(base)
      .expect(201);
    await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send(base)
      .expect(409);
    await request(server)
      .post(`/organizations/${org2.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send(base)
      .expect(201);

    await request(server)
      .post(`/organizations/00000000-0000-4000-8000-000000000099/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send(base)
      .expect(404);
    await request(server)
      .get(
        `/organizations/${org.id}/programs/00000000-0000-4000-8000-000000000099`
      )
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(404);
  });

  it('lists published programs publicly with filters, pagination, derived isOpen, and safe DTO', async () => {
    const admin = await registerAndLogin('prog-public-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const org = await makeOrg(admin.token, `Public Prog Org ${unique}`);
    const draftOrg = await makeOrg(admin.token, `Draft Prog Org ${unique}`);

    const base = {
      description: 'D',
      eligibilityCriteria: 'E',
      teachingLanguage: 'English',
      tuitionFeeAmount: 100,
      tuitionFeeCurrency: 'TND',
    };
    const openDeadline = '2099-01-01T00:00:00.000Z';
    const closedDeadline = '2000-01-01T00:00:00.000Z';

    const p1 = await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ...base,
        title: 'Open CS',
        field: 'CS',
        level: 'Bachelor',
        degree: 'BSc',
        applicationDeadline: openDeadline,
      })
      .expect(201);
    const p2 = await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ...base,
        title: 'Closed Math',
        field: 'Math',
        level: 'Master',
        degree: 'MSc',
        applicationDeadline: closedDeadline,
      })
      .expect(201);
    await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ...base,
        title: 'Draft CS',
        field: 'CS',
        level: 'Bachelor',
        degree: 'BSc',
        applicationDeadline: openDeadline,
      })
      .expect(201);

    await request(server)
      .post(`/organizations/${org.id}/programs/${p1.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    await request(server)
      .post(`/organizations/${org.id}/programs/${p2.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    await request(server)
      .post(`/organizations/${org.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);

    await request(server)
      .get(`/public/organizations/${draftOrg.slug}/programs`)
      .expect(404);

    const list = await request(server)
      .get(`/public/organizations/${org.slug}/programs`)
      .query({ limit: 10, offset: 0 })
      .expect(200);
    expect(list.body.total).toBe(2);
    expect(list.body.data).toHaveLength(2);
    const open = list.body.data.find(
      (p: { slug: string }) => p.slug === 'open-cs'
    ) as Record<string, unknown>;
    expect(open).toMatchObject({
      organizationId: org.id,
      organizationSlug: org.slug,
      status: 'PUBLISHED',
      isOpen: true,
      teachingLanguage: 'English',
      defaultLocale: 'fr',
    });
    expect(open).not.toHaveProperty('createdByAccountId');
    expect(open).not.toHaveProperty('createdAt');
    expect(open).not.toHaveProperty('updatedAt');
    expect(Array.isArray(open.translations)).toBe(true);
    const closed = list.body.data.find(
      (p: { slug: string }) => p.slug === 'closed-math'
    ) as { isOpen: boolean };
    expect(closed.isOpen).toBe(false);

    const filtered = await request(server)
      .get(`/public/organizations/${org.slug}/programs`)
      .query({ field: 'CS', level: 'Bachelor', degree: 'BSc' })
      .expect(200);
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.data[0].slug).toBe('open-cs');

    const detail = await request(server)
      .get(`/public/organizations/${org.slug}/programs/open-cs`)
      .expect(200);
    expect(detail.body.slug).toBe('open-cs');
    expect(detail.body).not.toHaveProperty('createdByAccountId');
    expect(detail.body.translations).toEqual(
      expect.arrayContaining([expect.objectContaining({ locale: 'fr' })])
    );

    await request(server)
      .get(`/public/organizations/${org.slug}/programs/draft-cs`)
      .expect(404);
    await request(server)
      .get(`/public/organizations/${org.slug}/programs/missing`)
      .expect(404);
  });

  it('lists all org-scoped programs for privileged managers and rejects unauthorized access', async () => {
    const admin = await registerAndLogin('prog-list-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'PLATFORM_STAFF' },
    });
    const other = await registerAndLogin('prog-list-other');
    const org = await makeOrg(admin.token, `Prog List Org ${unique}`);
    const base = {
      description: 'D',
      eligibilityCriteria: 'E',
      teachingLanguage: 'English',
      tuitionFeeAmount: 100,
      tuitionFeeCurrency: 'TND',
      applicationDeadline: '2099-01-01T00:00:00.000Z',
    };

    await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ...base,
        title: 'Draft One',
        field: 'CS',
        level: 'Bachelor',
        degree: 'BSc',
      })
      .expect(201);
    const p2 = await request(server)
      .post(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        ...base,
        title: 'Published One',
        field: 'Math',
        level: 'Master',
        degree: 'MSc',
      })
      .expect(201);
    await request(server)
      .post(`/organizations/${org.id}/programs/${p2.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);

    await request(server)
      .get(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${other.token}`)
      .expect(403);

    const res = await request(server)
      .get(`/organizations/${org.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .query({ limit: 10, offset: 0 })
      .expect(200);
    expect(res.body.total).toBe(2);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.limit).toBe(10);
    expect(res.body.offset).toBe(0);
    const statuses = res.body.data
      .map((p: { status: string }) => p.status)
      .sort();
    expect(statuses).toEqual(['DRAFT', 'PUBLISHED']);
    expect(res.body.data[0]).toHaveProperty('createdByAccountId');
  });
});
