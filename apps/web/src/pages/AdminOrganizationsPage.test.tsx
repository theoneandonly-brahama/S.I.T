import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listOrganizationsMock = vi.hoisted(() => vi.fn());
const loadSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return { ...actual, listOrganizations: listOrganizationsMock };
});
vi.mock('../auth/session.ts', () => ({ loadSession: loadSessionMock }));

import AdminOrganizationsPage from './AdminOrganizationsPage.tsx';

const session = {
  account: { id: 'a1', email: 'admin@sit.test', role: 'SUPER_ADMINISTRATOR' },
  tokens: { accessToken: 't', refreshToken: 'r' },
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/organizations']}>
      <Routes>
        <Route
          path="/admin/organizations"
          element={<AdminOrganizationsPage />}
        />
        <Route path="/login" element={<p>login</p>} />
        <Route path="/" element={<p>home</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminOrganizationsPage', () => {
  beforeEach(() => {
    listOrganizationsMock.mockReset();
    loadSessionMock.mockReset();
  });

  it('redirects anonymous users to login', async () => {
    loadSessionMock.mockReturnValue(null);
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('login')).toBeTruthy();
    });
  });

  it('renders organizations for platform admin', async () => {
    loadSessionMock.mockReturnValue(session);
    listOrganizationsMock.mockResolvedValue({
      data: [
        {
          id: 'o1',
          slug: 'uni',
          name: 'Uni',
          description: null,
          contactEmail: null,
          websiteUrl: null,
          location: null,
          accreditations: [],
          status: 'DRAFT',
          logoUploadId: null,
          createdByAccountId: 'a1',
          publishedAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      limit: 20,
      offset: 0,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Uni')).toBeTruthy();
    });
    expect(screen.getByText('DRAFT')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Manage' }).getAttribute('href')
    ).toBe('/admin/organizations/uni/manage');
  });
});
