import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getOrganizationBySlugMock = vi.hoisted(() => vi.fn());
const updateOrganizationMock = vi.hoisted(() => vi.fn());
const publishOrganizationMock = vi.hoisted(() => vi.fn());
const archiveOrganizationMock = vi.hoisted(() => vi.fn());
const listOrganizationMembershipsMock = vi.hoisted(() => vi.fn());
const listOrganizationInvitationsMock = vi.hoisted(() => vi.fn());
const listOrganizationProgramsMock = vi.hoisted(() => vi.fn());
const loadSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return {
    ...actual,
    getOrganizationBySlug: getOrganizationBySlugMock,
    updateOrganization: updateOrganizationMock,
    publishOrganization: publishOrganizationMock,
    archiveOrganization: archiveOrganizationMock,
    listOrganizationMemberships: listOrganizationMembershipsMock,
    listOrganizationInvitations: listOrganizationInvitationsMock,
    listOrganizationPrograms: listOrganizationProgramsMock,
  };
});
vi.mock('../auth/session.ts', () => ({ loadSession: loadSessionMock }));

import AdminOrganizationManagePage from './AdminOrganizationManagePage.tsx';

const session = {
  account: { id: 'a1', email: 'admin@sit.test', role: 'SUPER_ADMINISTRATOR' },
  tokens: { accessToken: 't', refreshToken: 'r' },
};
const org = {
  id: 'o1',
  slug: 'uni',
  name: 'Uni',
  description: 'Desc',
  contactEmail: 'a@b.com',
  websiteUrl: 'https://uni.test',
  location: 'Tunis',
  accreditations: ['A'],
  organizationType: 'UNIVERSITY' as const,
  defaultLocale: 'fr' as const,
  translations: [{ locale: 'fr' as const, name: 'Uni', description: 'Desc' }],
  status: 'DRAFT' as const,
  logoUploadId: null,
  createdByAccountId: 'a1',
  publishedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/organizations/uni/manage']}>
      <Routes>
        <Route
          path="/admin/organizations/:slug/manage"
          element={<AdminOrganizationManagePage />}
        />
        <Route path="/login" element={<p>login</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AdminOrganizationManagePage', () => {
  beforeEach(() => {
    getOrganizationBySlugMock.mockReset();
    updateOrganizationMock.mockReset();
    publishOrganizationMock.mockReset();
    archiveOrganizationMock.mockReset();
    listOrganizationMembershipsMock.mockReset();
    listOrganizationInvitationsMock.mockReset();
    listOrganizationProgramsMock.mockReset();
    loadSessionMock.mockReset();
    loadSessionMock.mockReturnValue(session);
    listOrganizationMembershipsMock.mockResolvedValue([]);
    listOrganizationInvitationsMock.mockResolvedValue([]);
    listOrganizationProgramsMock.mockResolvedValue({
      data: [],
      total: 0,
      limit: 50,
      offset: 0,
    });
  });

  it('loads and updates organization', async () => {
    getOrganizationBySlugMock.mockResolvedValue(org);
    updateOrganizationMock.mockResolvedValue({ ...org, name: 'Uni 2' });
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByDisplayValue('Uni').length).toBeGreaterThan(0);
    });
    fireEvent.change(screen.getByLabelText(/^Name$/i), {
      target: { value: 'Uni 2' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));
    await waitFor(() => {
      expect(updateOrganizationMock).toHaveBeenCalledWith(
        't',
        'o1',
        expect.objectContaining({ name: 'Uni 2' })
      );
    });
    await waitFor(() => {
      expect(screen.getByText('Organization updated.')).toBeTruthy();
    });
  });

  it('publishes organization', async () => {
    getOrganizationBySlugMock.mockResolvedValue(org);
    publishOrganizationMock.mockResolvedValue({
      ...org,
      status: 'PUBLISHED',
      publishedAt: '2026-01-02T00:00:00.000Z',
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getAllByDisplayValue('Uni').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getByRole('button', { name: /^Publish$/i }));
    await waitFor(() => {
      expect(publishOrganizationMock).toHaveBeenCalledWith('t', 'o1');
    });
    await waitFor(() => {
      expect(screen.getByText('Organization published.')).toBeTruthy();
    });
  });
});
