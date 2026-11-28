import { expect, test, type Page, type Route } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Sprint 3 browser journeys (family A).
 *
 * These tests drive the real React application in Chromium, but intercept
 * `/api/**` so each state is deterministic. They prove the UI flows and
 * request bodies; they do not replace the API's container-backed journey.
 */
const ACCOUNT_ID = 'student-1';
const REVIEWER_ID = 'reviewer-1';

type Role = 'STUDENT' | 'SUB_ADMINISTRATOR';

function account(role: Role, id: string) {
  return {
    id,
    email: role === 'STUDENT' ? 'student@sit.test' : 'review@sit.test',
    role,
    isVerified: true,
    isBanned: false,
    bannedAt: null,
    bannedUntil: null,
    createdAt: '2026-11-25T09:00:00.000Z',
    updatedAt: '2026-11-25T09:00:00.000Z',
  };
}

async function signInAs(page: Page, role: Role, id = ACCOUNT_ID) {
  const session = {
    account: account(role, id),
    tokens: {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresIn: 3600,
    },
  };
  await page.addInitScript((value) => {
    sessionStorage.setItem('sit.session', JSON.stringify(value));
  }, session);
}

async function reply(route: Route, status: number, body: unknown) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

function apiError(status: number, message: string) {
  return { statusCode: status, message, error: 'Error' };
}

const uploads = [
  {
    id: 'identity-1',
    accountId: ACCOUNT_ID,
    originalName: 'identity.pdf',
    storageKey: 'student-1/identity.pdf',
    mimeType: 'application/pdf',
    size: 12000,
    checksum: null,
    purpose: 'VERIFICATION_IDENTITY',
    createdAt: '2026-11-25T09:00:00.000Z',
  },
  {
    id: 'diploma-1',
    accountId: ACCOUNT_ID,
    originalName: 'diploma.pdf',
    storageKey: 'student-1/diploma.pdf',
    mimeType: 'application/pdf',
    size: 15000,
    checksum: null,
    purpose: 'VERIFICATION_DIPLOMA',
    createdAt: '2026-11-25T09:01:00.000Z',
  },
  {
    id: 'identity-2',
    accountId: ACCOUNT_ID,
    originalName: 'identity-two.png',
    storageKey: 'student-1/identity-two.png',
    mimeType: 'image/png',
    size: 20000,
    checksum: 'different',
    purpose: 'VERIFICATION_IDENTITY',
    createdAt: '2026-11-25T09:02:00.000Z',
  },
  {
    id: 'diploma-2',
    accountId: ACCOUNT_ID,
    originalName: 'diploma-two.pdf',
    storageKey: 'student-1/diploma-two.pdf',
    mimeType: 'application/pdf',
    size: 22000,
    checksum: 'another',
    purpose: 'VERIFICATION_DIPLOMA',
    createdAt: '2026-11-25T09:03:00.000Z',
  },
];

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: 'request-1',
    correlationId: 'corr-1',
    studentId: ACCOUNT_ID,
    state: 'pending',
    stateLabel: 'pending - awaiting review',
    attemptCount: 1,
    identityUploadId: 'identity-1',
    diplomaUploadId: 'diploma-1',
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
    ...overrides,
  };
}

function pendingStatus(attemptCount = 1) {
  return {
    ...request({ attemptCount }),
    evidence: [],
    rejectionReason: null,
  };
}

function rejectedStatus() {
  return {
    ...request({ state: 'rejected', stateLabel: 'rejected - attempt 1 or 2' }),
    evidence: [
      {
        attemptNumber: 1,
        slot: 'IDENTITY',
        uploadId: 'identity-1',
        createdAt: '2026-11-25T10:00:00.000Z',
        flags: [],
      },
      {
        attemptNumber: 1,
        slot: 'DIPLOMA',
        uploadId: 'diploma-1',
        createdAt: '2026-11-25T10:00:01.000Z',
        flags: [],
      },
    ],
    rejectionReason: {
      category: 'DOCUMENT_QUALITY',
      detail: 'The identity scan is unreadable.',
    },
  };
}

function queueItem(overrides: Record<string, unknown> = {}) {
  return {
    ...request(),
    studentId: 'student-2',
    evidence: [
      {
        attemptNumber: 1,
        slot: 'IDENTITY',
        uploadId: 'identity-1',
        createdAt: '2026-11-25T10:00:00.000Z',
        flags: [
          {
            slot: 'IDENTITY',
            severity: 'WARNING',
            matchedUploadId: 'other-account-upload',
            createdAt: '2026-11-25T10:00:05.000Z',
          },
        ],
      },
    ],
    ...overrides,
  };
}

async function assertNoBlockingAxe(page: Page, label: string) {
  await page.addStyleTag({
    content:
      '*, *::before, *::after { transition: none !important; animation: none !important; }',
  });
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter((v) =>
    ['critical', 'serious'].includes(v.impact ?? '')
  );
  expect(
    blocking.map((v) => `${v.id}: ${v.help}`),
    `axe violations: ${label}`
  ).toEqual([]);
}

test('student submits two distinct evidence slots and lands on status', async ({
  page,
}) => {
  await signInAs(page, 'STUDENT');
  let created = false;
  let body: unknown = null;

  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    const key = `${route.request().method()} ${url.pathname}`;
    if (key === 'GET /api/verification/requests/me/status') {
      return reply(
        route,
        created ? 200 : 404,
        created ? pendingStatus() : apiError(404, 'No verification request.')
      );
    }
    if (key === 'GET /api/upload') {
      return reply(route, 200, uploads);
    }
    if (key === 'POST /api/verification/requests') {
      body = route.request().postDataJSON();
      created = true;
      return reply(route, 201, request());
    }
    return reply(route, 404, apiError(404, 'Unexpected route.'));
  });

  await page.goto('/verification/submit');
  await expect(
    page.getByRole('heading', { name: /evidence submission/i })
  ).toBeVisible();
  await page.getByLabel(/choose identity document/i).selectOption('identity-1');
  await page.getByLabel(/choose diploma/i).selectOption('diploma-1');
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^submit evidence$/i }).click();

  await expect(page).toHaveURL(/\/verification\/status\?submitted=1/);
  await expect(page.getByText(/evidence submitted/i)).toBeVisible();
  expect(body).toEqual({
    identityUploadId: 'identity-1',
    diplomaUploadId: 'diploma-1',
  });
});

test('student resubmits after rejection and the stale reason disappears', async ({
  page,
}) => {
  await signInAs(page, 'STUDENT');
  let currentStatus: Record<string, unknown> = rejectedStatus();
  let body: unknown = null;

  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    const key = `${route.request().method()} ${url.pathname}`;
    if (key === 'GET /api/verification/requests/me/status') {
      return reply(route, 200, currentStatus);
    }
    if (key === 'GET /api/upload') {
      return reply(route, 200, uploads);
    }
    if (key === 'POST /api/verification/requests/request-1/submit') {
      body = route.request().postDataJSON();
      currentStatus = pendingStatus(2);
      return reply(route, 201, request({ attemptCount: 2 }));
    }
    return reply(route, 404, apiError(404, 'Unexpected route.'));
  });

  await page.goto('/verification/status');
  await expect(page.getByText(/identity scan is unreadable/i)).toBeVisible();
  await page.getByRole('button', { name: /resubmit evidence/i }).click();
  await page.getByLabel(/choose identity document/i).selectOption('identity-2');
  await page.getByLabel(/choose diploma/i).selectOption('diploma-2');
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();
  await page.getByRole('button', { name: /resubmit evidence/i }).click();

  await expect(page).toHaveURL(/\/verification\/status\?submitted=1/);
  await expect(page.getByText(/unreadable/i)).toHaveCount(0);
  await expect(
    page.getByText(/pending - awaiting review/i).first()
  ).toBeVisible();
  expect(body).toEqual({
    identityUploadId: 'identity-2',
    diplomaUploadId: 'diploma-2',
  });
});

test('notifications show stored outcomes without a local read mutation', async ({
  page,
}) => {
  await signInAs(page, 'STUDENT');
  let readCalls = 0;
  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() !== 'GET') {
      readCalls += 1;
    }
    if (url.pathname === '/api/verification/notifications/me') {
      return reply(route, 200, [
        {
          id: 'notify-1',
          requestId: 'request-1',
          correlationId: 'corr-1',
          type: 'REJECTED',
          title: 'Verification update',
          body: 'Your evidence was rejected.',
          readAt: null,
          createdAt: '2026-11-25T12:00:00.000Z',
        },
        {
          id: 'notify-2',
          requestId: 'request-1',
          correlationId: 'corr-1',
          type: 'APPROVED',
          title: 'Verification update',
          body: 'Your profile is verified.',
          readAt: '2026-11-25T13:00:00.000Z',
          createdAt: '2026-11-25T13:00:00.000Z',
        },
      ]);
    }
    return reply(route, 404, apiError(404, 'Unexpected route.'));
  });

  await page.goto('/verification/notifications');
  await expect(page.getByText(/source of truth/i)).toBeVisible();
  await expect(page.getByText('Unread')).toBeVisible();
  await expect(page.getByText('Read', { exact: true })).toBeVisible();
  await page.locator('details').first().locator('summary').click();
  await expect(
    page.getByRole('link', { name: /view verification status/i })
  ).toBeVisible();
  expect(readCalls).toBe(0);
});

test('reviewer rejects with a structured reason and full flag detail', async ({
  page,
}) => {
  await signInAs(page, 'SUB_ADMINISTRATOR', REVIEWER_ID);
  let body: unknown = null;
  let queue: unknown[] = [
    queueItem({ id: 'request-1', studentId: REVIEWER_ID }),
    queueItem({ id: 'request-2' }),
  ];

  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    const key = `${route.request().method()} ${url.pathname}`;
    if (key === 'GET /api/verification/review/queue') {
      return reply(route, 200, queue);
    }
    if (key === 'POST /api/verification/review/request-2/decision') {
      body = route.request().postDataJSON();
      queue = [];
      return reply(route, 201, request({ id: 'request-2' }));
    }
    return reply(route, 404, apiError(404, 'Unexpected route.'));
  });

  await page.goto('/review');
  await expect(
    page.getByRole('button', {
      name: /not allowed for your own account/i,
    })
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Review request request-2' }).click();
  await expect(page).toHaveURL(/\/review\/request-2/);
  await expect(page.getByText(/other-account-upload/i)).toBeVisible();

  await page.getByLabel(/^reject$/i).check();
  await page.getByLabel(/rejection category/i).selectOption('DOCUMENT_QUALITY');
  await page
    .getByLabel(/rejection detail/i)
    .fill('The uploaded identity document is unreadable.');
  await page.getByRole('button', { name: /continue to confirmation/i }).click();
  await page.getByRole('button', { name: /reject request/i }).click();

  await expect(page).toHaveURL(/\/review\?decided=1/);
  await expect(page.getByText(/decision recorded/i)).toBeVisible();
  expect(body).toEqual({
    decision: 'rejected',
    reason: {
      category: 'DOCUMENT_QUALITY',
      detail: 'The uploaded identity document is unreadable.',
    },
  });
});

test('reviewer sees a 409 when another decision wins', async ({ page }) => {
  await signInAs(page, 'SUB_ADMINISTRATOR', REVIEWER_ID);
  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    const key = `${route.request().method()} ${url.pathname}`;
    if (key === 'GET /api/verification/review/queue') {
      return reply(route, 200, [queueItem({ id: 'request-2' })]);
    }
    if (key === 'POST /api/verification/review/request-2/decision') {
      return reply(
        route,
        409,
        apiError(409, 'This request was already decided.')
      );
    }
    return reply(route, 404, apiError(404, 'Unexpected route.'));
  });

  await page.goto('/review/request-2');
  await page.getByLabel(/^approve$/i).check();
  await page.getByRole('button', { name: /continue to confirmation/i }).click();
  await page.getByRole('button', { name: /approve request/i }).click();
  await expect(page.getByText(/already decided/i)).toBeVisible();
});

test('new verification surfaces are axe-clean in both themes', async ({
  page,
}) => {
  await signInAs(page, 'STUDENT');
  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/verification/requests/me/status') {
      return reply(route, 200, pendingStatus());
    }
    if (url.pathname === '/api/verification/notifications/me') {
      return reply(route, 200, []);
    }
    return reply(route, 404, apiError(404, 'Unexpected route.'));
  });

  for (const path of ['/verification/status', '/verification/notifications']) {
    await page.goto(path);
    await assertNoBlockingAxe(page, `${path} light`);
  }

  await page.goto('/verification/status');
  await page
    .getByRole('button', { name: account('STUDENT', ACCOUNT_ID).email })
    .click();
  await page.getByRole('button', { name: /dark mode|light mode/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await assertNoBlockingAxe(page, '/verification/status dark');
});
