import { expect, test, type Page, type Route } from '@playwright/test';

type Role =
  'STUDENT' | 'SUB_ADMINISTRATOR' | 'SUPER_ADMINISTRATOR' | 'PLATFORM_STAFF';

function account(role: Role) {
  return {
    id: `${role.toLowerCase()}-1`,
    email: `${role.toLowerCase()}@sit.test`,
    role,
    isVerified: true,
    isBanned: false,
    bannedAt: null,
    bannedUntil: null,
    createdAt: '2026-11-25T09:00:00.000Z',
    updatedAt: '2026-11-25T09:00:00.000Z',
  };
}

async function signInAs(page: Page, role: Role) {
  await page.addInitScript(
    (value) => {
      sessionStorage.setItem('sit.session', JSON.stringify(value));
    },
    {
      account: account(role),
      tokens: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresIn: 3600,
      },
    }
  );
}

async function fulfillJson(route: Route, status: number, body: unknown) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

test('anonymous visitor sees only home/organizations and org click shows gate popup', async ({
  page,
}) => {
  await page.route('**/api/organizations/public**', (route) =>
    fulfillJson(route, 200, {
      data: [
        {
          id: 'org-1',
          slug: 'uni-tunis',
          name: 'University of Tunis',
          description: 'Desc',
          location: 'Tunis',
          accreditations: [],
          logoUrl: null,
          publishedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      limit: 12,
      offset: 0,
    })
  );
  await page.goto('/organizations');
  await expect(page.getByRole('link', { name: /home/i }).first()).toBeVisible();
  await expect(
    page.getByRole('link', { name: /organizations/i }).first()
  ).toBeVisible();
  await expect(page.getByRole('link', { name: /^programs$/i })).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: /^opportunities$/i })
  ).toHaveCount(0);
  await page.getByRole('link', { name: /University of Tunis/i }).click();
  await expect(page.getByText(/Create and verify your account/i)).toBeVisible();
  await expect(page).toHaveURL(/\/organizations$/);
});

test('offers and scholarships routes redirect to opportunities tabs', async ({
  page,
}) => {
  await signInAs(page, 'STUDENT');
  await page.route('**/api/scholarships/public**', (route) =>
    fulfillJson(route, 200, { data: [], total: 0, limit: 12, offset: 0 })
  );
  await page.route('**/api/alternance-offers/public**', (route) =>
    fulfillJson(route, 200, { data: [], total: 0, limit: 12, offset: 0 })
  );
  await page.goto('/offers');
  await expect(page).toHaveURL(/\/opportunities\?tab=offers/);
  await page.goto('/scholarships');
  await expect(page).toHaveURL(/\/opportunities\?tab=scholarships/);
});

test('review queue is accessible to all three review roles', async ({
  page,
}) => {
  for (const role of [
    'SUB_ADMINISTRATOR',
    'SUPER_ADMINISTRATOR',
    'PLATFORM_STAFF',
  ] as Role[]) {
    await page.context().clearCookies();
    await page.goto('about:blank');
    await signInAs(page, role);
    await page.route('**/api/verification/review/queue', (route) =>
      fulfillJson(route, 200, [])
    );
    await page.route(
      '**/api/verification/notifications/unread-count',
      (route) => fulfillJson(route, 200, { count: 0 })
    );
    await page.route('**/api/verification/notifications**', (route) =>
      fulfillJson(route, 200, [])
    );
    await page.goto('/review');
    await expect(
      page.getByRole('heading', { name: /review queue/i })
    ).toBeVisible();
    await expect(page.getByText(/authorized reviewers/i)).toHaveCount(0);
  }
});

test('student is blocked from review queue', async ({ page }) => {
  await signInAs(page, 'STUDENT');
  await page.goto('/review');
  await expect(page.getByText(/authorized reviewers/i)).toBeVisible();
});

test('program search filters collapse after search and show applied chips', async ({
  page,
}) => {
  await signInAs(page, 'STUDENT');
  await page.route('**/api/recommendations/me**', (route) =>
    fulfillJson(route, 200, [])
  );
  await page.route('**/api/programs/public/search**', (route) =>
    fulfillJson(route, 200, { data: [], nextCursor: null })
  );
  await page.goto('/search');
  await expect(page.getByText(/^Filters$/)).toBeVisible();
  await page.getByPlaceholder(/Search/i).fill('computer');
  await page.getByRole('button', { name: /^Search$/i }).click();
  await expect(page.getByText(/Applied filters/i)).toBeVisible();
  await expect(page.getByText(/computer/i).first()).toBeVisible();
});

test('opportunities page shows tabs and loads tab data', async ({ page }) => {
  await signInAs(page, 'STUDENT');
  await page.route('**/api/scholarships/public**', (route) =>
    fulfillJson(route, 200, {
      data: [
        {
          id: 's1',
          slug: 'sch-1',
          organizationSlug: 'org',
          translations: [],
          title: 'Scholarship One',
          description: 'Desc',
          closingDate: '2027-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      limit: 12,
      offset: 0,
    })
  );
  await page.route('**/api/alternance-offers/public**', (route) =>
    fulfillJson(route, 200, {
      data: [
        {
          id: 'o1',
          slug: 'off-1',
          organizationSlug: 'org',
          contractType: 'APPRENTICESHIP',
          location: 'Tunis',
          translations: [],
          title: 'Offer One',
          description: 'Desc',
          startDate: '2027-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      limit: 12,
      offset: 0,
    })
  );
  await page.goto('/opportunities');
  await expect(page.getByText('Scholarship One')).toBeVisible();
  await page.getByRole('button', { name: /Alternance offers/i }).click();
  await expect(page.getByText('Offer One')).toBeVisible();
});
