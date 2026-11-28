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

describe('Organization API (integration, real PostgreSQL)', () => {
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
    if (!process.env.DATABASE_URL) {
      throw new Error('Testcontainers did not publish DATABASE_URL.');
    }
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

  it('allows SUPER_ADMINISTRATOR to create and read organizations', async () => {
    const admin = await registerAndLogin('org-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    const created = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        name: 'University of Tunis',
        description: 'Public university',
        contactEmail: 'Contact@UT.TN',
        websiteUrl: 'https://ut.example.com',
        location: 'Tunis',
        accreditations: ['AACSB', 'AACSB'],
      })
      .expect(201);

    expect(created.body).toMatchObject({
      name: 'University of Tunis',
      slug: 'university-of-tunis',
      description: 'Public university',
      contactEmail: 'contact@ut.tn',
      websiteUrl: 'https://ut.example.com/',
      location: 'Tunis',
      accreditations: ['AACSB'],
      status: 'DRAFT',
      logoUploadId: null,
      createdByAccountId: admin.accountId,
      publishedAt: null,
    });

    const byId = await request(server)
      .get(`/organizations/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(byId.body.id).toBe(created.body.id);

    const bySlug = await request(server)
      .get(`/organizations/by-slug/${created.body.slug}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(bySlug.body.id).toBe(created.body.id);
  });

  it('rejects unauthenticated and insufficient-role requests', async () => {
    const student = await registerAndLogin('org-student');

    await request(server)
      .post('/organizations')
      .send({ name: 'No Auth' })
      .expect(401);

    await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${student.token}`)
      .send({ name: 'Student Org' })
      .expect(403);

    await request(server)
      .get('/organizations/00000000-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(403);
  });

  it('rejects invalid bodies and duplicate slugs', async () => {
    const staff = await registerAndLogin('org-staff');
    await prisma.account.update({
      where: { id: staff.accountId },
      data: { role: 'PLATFORM_STAFF' },
    });

    await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${staff.token}`)
      .send({ name: '' })
      .expect(400);

    await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${staff.token}`)
      .send({ name: 'Unique Org', slug: 'unique-org' })
      .expect(201);

    await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${staff.token}`)
      .send({ name: 'Another', slug: 'unique-org' })
      .expect(409);
  });

  it('returns 404 for missing organizations', async () => {
    const admin = await registerAndLogin('org-reader');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    await request(server)
      .get('/organizations/00000000-0000-4000-8000-000000000099')
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(404);

    await request(server)
      .get('/organizations/by-slug/missing-org')
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(404);
  });

  it('updates, publishes, archives, and exposes only published orgs publicly', async () => {
    const admin = await registerAndLogin('org-publisher');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    const created = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Draft Org', description: 'before' })
      .expect(201);

    const slug = created.body.slug as string;

    await request(server).get(`/public/organizations/${slug}`).expect(404);

    const updated = await request(server)
      .patch(`/organizations/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        name: 'Published Org',
        description: 'after',
        contactEmail: 'ORG@EXAMPLE.COM',
        websiteUrl: 'https://example.com',
        location: 'Tunis',
        accreditations: ['AACSB'],
      })
      .expect(200);

    expect(updated.body).toMatchObject({
      name: 'Published Org',
      description: 'after',
      contactEmail: 'org@example.com',
      websiteUrl: 'https://example.com/',
      location: 'Tunis',
      accreditations: ['AACSB'],
      status: 'DRAFT',
    });

    const published = await request(server)
      .post(`/organizations/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    expect(published.body.status).toBe('PUBLISHED');
    expect(published.body.publishedAt).toEqual(expect.any(String));

    const publicRead = await request(server)
      .get(`/public/organizations/${published.body.slug}`)
      .expect(200);
    expect(publicRead.body).toMatchObject({
      id: created.body.id,
      slug: published.body.slug,
      name: 'Published Org',
      status: 'PUBLISHED',
    });
    expect(publicRead.body).not.toHaveProperty('createdByAccountId');
    expect(publicRead.body).not.toHaveProperty('createdAt');
    expect(publicRead.body).not.toHaveProperty('updatedAt');

    const archived = await request(server)
      .post(`/organizations/${created.body.id}/archive`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    expect(archived.body.status).toBe('ARCHIVED');

    await request(server)
      .get(`/public/organizations/${published.body.slug}`)
      .expect(404);

    const republished = await request(server)
      .post(`/organizations/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    expect(republished.body.status).toBe('PUBLISHED');
  });

  it('enforces roles and validation on organization mutations', async () => {
    const admin = await registerAndLogin('org-mutation-admin');
    const student = await registerAndLogin('org-mutation-student');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    const created = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Mutable Org' })
      .expect(201);

    await request(server)
      .patch(`/organizations/${created.body.id}`)
      .set('Authorization', `Bearer ${student.token}`)
      .send({ name: 'Hacked' })
      .expect(403);

    await request(server)
      .patch(`/organizations/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ websiteUrl: 'javascript:alert(1)' })
      .expect(400);

    await request(server)
      .post(`/organizations/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${student.token}`)
      .expect(403);
  });

  it('lists only published organizations publicly with pagination bounds', async () => {
    const admin = await registerAndLogin('org-list-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    const draft = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Draft List Org' })
      .expect(201);
    const published = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Published List Org' })
      .expect(201);
    await request(server)
      .post(`/organizations/${published.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);

    const list = await request(server)
      .get('/public/organizations?limit=1&offset=0')
      .expect(200);
    expect(list.body.limit).toBe(1);
    expect(list.body.offset).toBe(0);
    expect(list.body.total).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(list.body.data)).toBe(true);
    for (const org of list.body.data) {
      expect(org.status).toBe('PUBLISHED');
      expect(org).not.toHaveProperty('createdByAccountId');
      expect(org).not.toHaveProperty('createdAt');
      expect(org).not.toHaveProperty('updatedAt');
    }
    expect(
      list.body.data.some((o: { id: string }) => o.id === draft.body.id)
    ).toBe(false);
  });

  it('records organization audit events for privileged mutations', async () => {
    const admin = await registerAndLogin('org-audit-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });

    const created = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Audit Org' })
      .expect(201);

    await request(server)
      .patch(`/organizations/${created.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ description: 'Updated' })
      .expect(200);
    await request(server)
      .post(`/organizations/${created.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    await request(server)
      .post(`/organizations/${created.body.id}/archive`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);

    const events = await prisma.organizationAuditEvent.findMany({
      where: { organizationId: created.body.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((e) => e.transition)).toEqual([
      'create',
      'update',
      'publish',
      'archive',
    ]);
    for (const event of events) {
      expect(event.actorKind).toBe('REVIEWER');
      expect(event.actorRef).toEqual(expect.any(String));
    }
  });

  it('lists organizations for platform roles with all statuses', async () => {
    const admin = await registerAndLogin('org-list-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const student = await registerAndLogin('org-list-student');

    const created = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `List Org ${unique}` })
      .expect(201);

    const list = await request(server)
      .get('/organizations?limit=20&offset=0')
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    expect(Array.isArray(list.body.data)).toBe(true);
    expect(list.body.total).toBeGreaterThanOrEqual(1);
    expect(list.body.limit).toBe(20);
    expect(list.body.offset).toBe(0);
    expect(
      list.body.data.some((o: { id: string }) => o.id === created.body.id)
    ).toBe(true);
    for (const org of list.body.data) {
      expect(org).toHaveProperty('createdByAccountId');
      expect(org).toHaveProperty('status');
    }

    await request(server)
      .get('/organizations')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(403);
    await request(server).get('/organizations').expect(401);
  });

  it('restricts organizationType changes to platform administrators', async () => {
    const admin = await registerAndLogin('org-type-admin');
    await prisma.account.update({
      where: { id: admin.accountId },
      data: { role: 'SUPER_ADMINISTRATOR' },
    });
    const owner = await registerAndLogin('org-type-owner');
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `Type Org ${unique}` })
      .expect(201);
    await prisma.organizationMembership.create({
      data: {
        organizationId: org.body.id,
        accountId: owner.accountId,
        role: 'ORGANIZATION_ADMIN',
        status: 'ACTIVE',
        createdByAccountId: admin.accountId,
      },
    });

    await request(server)
      .patch(`/organizations/${org.body.id}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ organizationType: 'ALTERNANCE_COMPANY' })
      .expect(403);

    const byPlatform = await request(server)
      .patch(`/organizations/${org.body.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ organizationType: 'ALTERNANCE_COMPANY' })
      .expect(200);
    expect(byPlatform.body.organizationType).toBe('ALTERNANCE_COMPANY');
  });
});
