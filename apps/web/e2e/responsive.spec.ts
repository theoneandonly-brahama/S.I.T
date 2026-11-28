import { test, expect, type Page, type Route } from '@playwright/test';

/**
 * Mobile-viewport smoke test (D-008: mobile viewport emulation).
 * Runs only in the `mobile` project (Pixel 7). Verifies the
 * responsive shell for anonymous visitors: header exposes the menu
 * with login/register actions, no authenticated account links, and
 * the home page renders without horizontal overflow.
 */
test('mobile: anonymous header offers login/register and home renders without overflow', async ({
  page,
}) => {
  await page.goto('/');

  await page.getByRole('button', { name: /open menu/i }).click();
  await expect(
    page
      .locator('header')
      .getByRole('link', { name: /sign in|log in/i })
      .last()
  ).toBeVisible();
  await expect(
    page
      .locator('header')
      .getByRole('link', { name: /create account|register|sign up/i })
      .last()
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /^profile$/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^documents$/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /^settings$/i })).toHaveCount(0);

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

/**
 * Sprint 3 mobile checks. API responses are intercepted so the viewport
 * behaviour is deterministic and independent of database state.
 */
async function signIn(page: Page, role: 'STUDENT' | 'SUB_ADMINISTRATOR') {
  const session = {
    account: {
      id: role === 'STUDENT' ? 'student-1' : 'reviewer-1',
      email: role === 'STUDENT' ? 'student@sit.test' : 'review@sit.test',
      role,
      isVerified: true,
      isBanned: false,
      bannedAt: null,
      bannedUntil: null,
      createdAt: '2026-11-25T09:00:00.000Z',
      updatedAt: '2026-11-25T09:00:00.000Z',
    },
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

async function json(route: Route, status: number, body: unknown) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

async function expectNoOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );
  expect(overflow, label).toBeLessThanOrEqual(1);
}

test('mobile: student verification pages stack without horizontal overflow', async ({
  page,
}) => {
  await signIn(page, 'STUDENT');
  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/verification/requests/me/status') {
      return json(route, 404, {
        statusCode: 404,
        message: 'No verification request.',
        error: 'Not Found',
      });
    }
    if (url.pathname === '/api/upload') {
      return json(route, 200, []);
    }
    if (url.pathname === '/api/verification/notifications/me') {
      return json(route, 200, []);
    }
    return json(route, 404, {
      statusCode: 404,
      message: 'Unexpected route.',
      error: 'Not Found',
    });
  });

  await page.goto('/verification/submit');
  await expect(
    page.getByRole('heading', { name: /evidence submission/i })
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /identity document/i })
  ).toBeVisible();
  await expectNoOverflow(page, 'submit viewport');

  await page.goto('/verification/notifications');
  await expect(
    page.getByText(/no verification notifications yet/i)
  ).toBeVisible();
  await expectNoOverflow(page, 'notifications viewport');
});

test('mobile: reviewer queue uses cards without horizontal overflow', async ({
  page,
}) => {
  await signIn(page, 'SUB_ADMINISTRATOR');
  await page.route('http://localhost:5173/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/verification/review/queue') {
      return json(route, 200, [
        {
          id: 'request-1',
          correlationId: 'corr-1',
          studentId: 'student-2',
          state: 'pending',
          stateLabel: 'pending - awaiting review',
          attemptCount: 1,
          identityUploadId: 'identity-1',
          diplomaUploadId: 'diploma-1',
          createdAt: '2026-11-25T10:00:00.000Z',
          updatedAt: '2026-11-25T10:00:00.000Z',
          evidence: [],
        },
      ]);
    }
    return json(route, 404, {
      statusCode: 404,
      message: 'Unexpected route.',
      error: 'Not Found',
    });
  });

  await page.goto('/review');
  await expect(
    page.getByRole('heading', { name: /review queue/i })
  ).toBeVisible();
  await expectNoOverflow(page, 'review viewport');
});
