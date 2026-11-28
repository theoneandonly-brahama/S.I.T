import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listPublicOrganizationsMock = vi.hoisted(() => vi.fn());
const loadSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return { ...actual, listPublicOrganizations: listPublicOrganizationsMock };
});
vi.mock('../auth/session.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../auth/session.ts')>();
  return { ...actual, loadSession: loadSessionMock };
});

import OrganizationsPage from './OrganizationsPage.tsx';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/organizations']}>
      <Routes>
        <Route path="/organizations" element={<OrganizationsPage />} />
        <Route path="/organizations/:slug" element={<div>detail</div>} />
      </Routes>
    </MemoryRouter>
  );
}

const org = {
  id: 'org-1',
  slug: 'uni-tunis',
  name: 'University of Tunis',
  description: 'A public university.',
  location: 'Tunis',
  websiteUrl: 'https://example.edu',
  contactEmail: 'info@example.edu',
  accreditations: ['State accredited'],
  logoUrl: 'https://cdn.example/logo.png',
  publishedAt: '2026-01-01T00:00:00.000Z',
};

describe('OrganizationsPage', () => {
  beforeEach(() => {
    listPublicOrganizationsMock.mockReset();
    loadSessionMock.mockReset();
    loadSessionMock.mockReturnValue(null);
  });

  it('renders published organizations', async () => {
    listPublicOrganizationsMock.mockResolvedValue({
      data: [org],
      total: 1,
      limit: 12,
      offset: 0,
    });
    renderPage();
    expect(screen.getByText(/Loading organizations/i)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('University of Tunis')).toBeTruthy();
    });
    expect(screen.getByText('A public university.')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /University of Tunis/i })
        .getAttribute('href')
    ).toBe('/organizations/uni-tunis');
  });

  it('shows auth gate popup for anonymous org click and blocks navigation', async () => {
    listPublicOrganizationsMock.mockResolvedValue({
      data: [org],
      total: 1,
      limit: 12,
      offset: 0,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('University of Tunis')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('link', { name: /University of Tunis/i }));
    expect(screen.getByRole('status').textContent).toMatch(
      /Create and verify your account/i
    );
    expect(screen.queryByText('detail')).toBeNull();
  });

  it('renders empty state', async () => {
    listPublicOrganizationsMock.mockResolvedValue({
      data: [],
      total: 0,
      limit: 12,
      offset: 0,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText(/No published organizations yet/i)).toBeTruthy();
    });
  });

  it('renders API errors', async () => {
    listPublicOrganizationsMock.mockRejectedValue(new Error('boom'));
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('boom');
    });
  });
});
