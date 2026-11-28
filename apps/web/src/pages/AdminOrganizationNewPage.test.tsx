import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const createOrganizationMock = vi.hoisted(() => vi.fn());
const loadSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return { ...actual, createOrganization: createOrganizationMock };
});
vi.mock('../auth/session.ts', () => ({ loadSession: loadSessionMock }));

import AdminOrganizationNewPage from './AdminOrganizationNewPage.tsx';

const session = {
  account: { id: 'a1', email: 'admin@sit.test', role: 'SUPER_ADMINISTRATOR' },
  tokens: { accessToken: 't', refreshToken: 'r' },
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/organizations/new']}>
      <Routes>
        <Route
          path="/admin/organizations/new"
          element={<AdminOrganizationNewPage />}
        />
        <Route
          path="/admin/organizations/:slug/manage"
          element={<p>manage page</p>}
        />
        <Route path="/login" element={<p>login</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminOrganizationNewPage', () => {
  beforeEach(() => {
    createOrganizationMock.mockReset();
    loadSessionMock.mockReset();
  });

  it('creates organization and navigates to manage page', async () => {
    loadSessionMock.mockReturnValue(session);
    createOrganizationMock.mockResolvedValue({
      id: 'o1',
      slug: 'uni',
      name: 'Uni',
      description: null,
      contactEmail: null,
      websiteUrl: null,
      location: null,
      accreditations: [],
      organizationType: 'UNIVERSITY',
      defaultLocale: 'fr',
      translations: [{ locale: 'fr', name: 'Uni', description: null }],
      status: 'DRAFT',
      logoUploadId: null,
      createdByAccountId: 'a1',
      publishedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    renderPage();
    fireEvent.change(screen.getByLabelText(/^Name$/i), {
      target: { value: 'Uni' },
    });
    fireEvent.change(screen.getByLabelText(/^Name \(FR\)$/i), {
      target: { value: 'Uni' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create/i }));
    await waitFor(() => {
      expect(createOrganizationMock).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.getByText('manage page')).toBeTruthy();
    });
  });
});
