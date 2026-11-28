import 'reflect-metadata';
import '../vitest.setup';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './app.module.js';
import { configureApp } from './common/configure-app.js';
import { PrismaService } from './prisma/prisma.service.js';
import {
  OBJECT_STORAGE,
  type ObjectStoragePort,
} from './storage/storage-contract.js';

describe('Sprint 5 features (integration)', () => {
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
  async function registerAndLogin(label: string, role?: string) {
    const email = `${label}_${unique}@sit.test`;
    const reg = await request(server)
      .post('/auth/register')
      .send({ email, password })
      .expect(201);
    await request(server)
      .get('/confirmation-token/verify')
      .query({ token: reg.body.confirmation.token })
      .expect(200);
    if (role)
      await prisma.account.update({
        where: { id: reg.body.account.id },
        data: {
          role: role as
            | 'SUPER_ADMINISTRATOR'
            | 'STUDENT'
            | 'PLATFORM_STAFF'
            | 'SUB_ADMINISTRATOR'
            | 'UNIVERSITY_EMPLOYEE'
            | 'ADVISER',
        },
      });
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

  it('searches published programs with filters and keyset cursor', async () => {
    const admin = await registerAndLogin('s5-admin', 'SUPER_ADMINISTRATOR');
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `Search Org ${unique}`, location: 'Tunis' })
      .expect(201);
    await request(server)
      .post(`/organizations/${org.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    for (let i = 0; i < 3; i++) {
      const p = await request(server)
        .post(`/organizations/${org.body.id}/programs`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          title: `Prog ${i} ${unique}`,
          description: 'Computer science data',
          field: 'Computer Science',
          level: 'Bachelor',
          degree: 'BSc',
          eligibilityCriteria: 'BAC',
          teachingLanguage: 'English',
          tuitionFeeAmount: 1000 + i,
          tuitionFeeCurrency: 'USD',
          applicationDeadline: '2027-01-01T00:00:00.000Z',
        })
        .expect(201);
      await request(server)
        .post(`/organizations/${org.body.id}/programs/${p.body.id}/publish`)
        .set('Authorization', `Bearer ${admin.token}`)
        .expect(201);
    }
    const page1 = await request(server)
      .get('/public/programs/search')
      .query({ q: 'Computer', city: 'Tunis', limit: 2 })
      .expect(200);
    expect(page1.body.data.length).toBe(2);
    expect(page1.body.nextCursor).toBeTruthy();
    const page2 = await request(server)
      .get('/public/programs/search')
      .query({
        q: 'Computer',
        city: 'Tunis',
        limit: 2,
        cursor: page1.body.nextCursor,
      })
      .expect(200);
    expect(page2.body.data.length).toBeGreaterThanOrEqual(1);
    const ids = new Set(
      [...page1.body.data, ...page2.body.data].map((p: { id: string }) => p.id)
    );
    expect(ids.size).toBe(page1.body.data.length + page2.body.data.length);
  });

  it('supports favorites add/remove/delta with tombstones', async () => {
    const admin = await registerAndLogin('fav-admin', 'SUPER_ADMINISTRATOR');
    const user = await registerAndLogin('fav-user');
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `Fav Org ${unique}` })
      .expect(201);
    await request(server)
      .post(`/organizations/${org.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);

    const created = await request(server)
      .post('/favorites')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ targetType: 'ORGANIZATION', targetId: org.body.id })
      .expect(201);
    expect(created.body.deletedAt).toBeNull();
    const list = await request(server)
      .get('/favorites')
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200);
    expect(
      list.body.data.some(
        (f: { id: string; deletedAt: string | null }) =>
          f.id === created.body.id
      )
    ).toBe(true);

    const removed = await request(server)
      .delete(`/favorites/${created.body.id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .expect(200);
    expect(removed.body.deletedAt).toBeTruthy();
    const delta = await request(server)
      .get('/favorites/delta')
      .set('Authorization', `Bearer ${user.token}`)
      .query({ since: '2000-01-01T00:00:00.000Z' })
      .expect(200);
    expect(
      delta.body.data.some(
        (f: { id: string; deletedAt: string | null }) =>
          f.id === created.body.id && f.deletedAt
      )
    ).toBe(true);

    const draftOrg = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `Draft Fav Org ${unique}` })
      .expect(201);
    await request(server)
      .post('/favorites')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ targetType: 'ORGANIZATION', targetId: draftOrg.body.id })
      .expect(404);
  });

  it('returns deterministic explainable recommendations with eligibility exclusion', async () => {
    const admin = await registerAndLogin('rec-admin', 'SUPER_ADMINISTRATOR');
    const student = await registerAndLogin('rec-student');
    await prisma.profile.create({
      data: {
        accountId: student.accountId,
        firstName: 'S',
        lastName: 'T',
        nationality: 'Tunisian',
        studyLevel: 'Bachelor',
        maxBudgetTnd: 5000,
        interests: ['computer', 'data'],
        skills: ['computer', 'data'],
      },
    });
    const org = await request(server)
      .post('/organizations')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: `Rec Org ${unique}` })
      .expect(201);
    await request(server)
      .post(`/organizations/${org.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(201);
    const p1 = await request(server)
      .post(`/organizations/${org.body.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Data Science',
        description: 'data',
        field: 'Computer Science',
        level: 'Bachelor',
        degree: 'BSc',
        eligibilityCriteria: 'Open to all applicants',
        teachingLanguage: 'English',
        tuitionFeeAmount: 1000,
        tuitionFeeCurrency: 'TND',
        applicationDeadline: '2027-01-01T00:00:00.000Z',
      })
      .expect(201);
    const p2 = await request(server)
      .post(`/organizations/${org.body.id}/programs`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'History',
        description: 'history',
        field: 'Arts',
        level: 'Bachelor',
        degree: 'BA',
        eligibilityCriteria: 'Open to all applicants',
        teachingLanguage: 'English',
        tuitionFeeAmount: 500,
        tuitionFeeCurrency: 'TND',
        applicationDeadline: '2020-01-01T00:00:00.000Z',
      })
      .expect(201);
    const pub1 = await request(server)
      .post(`/organizations/${org.body.id}/programs/${p1.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(pub1.status, JSON.stringify(pub1.body)).toBe(201);
    const pub2 = await request(server)
      .post(`/organizations/${org.body.id}/programs/${p2.body.id}/publish`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(pub2.status, JSON.stringify(pub2.body)).toBe(201);

    const rec = await request(server)
      .get('/recommendations/programs')
      .set('Authorization', `Bearer ${student.token}`)
      .expect(200);
    expect(rec.body.generatedAt).toBeTruthy();
    const ids = rec.body.data.map(
      (r: {
        program: { id: string };
        reasons: unknown[];
        incompleteProfile: string[];
      }) => r.program.id
    );
    expect(ids).toContain(p1.body.id);
    expect(ids).not.toContain(p2.body.id); // eligibility exclusion
    const first = rec.body.data.find(
      (r: {
        program: { id: string };
        reasons: unknown[];
        incompleteProfile: string[];
      }) => r.program.id === p1.body.id
    );
    expect(first.reasons.length).toBeGreaterThan(0);
    expect(first.incompleteProfile).toEqual([]);
  });
});
