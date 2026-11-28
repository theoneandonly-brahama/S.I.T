import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getPublicOrganizationMock = vi.hoisted(() => vi.fn());
const listPublicProgramsMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return {
    ...actual,
    getPublicOrganization: getPublicOrganizationMock,
    listPublicPrograms: listPublicProgramsMock,
  };
});

import OrganizationDetailPage from './OrganizationDetailPage.tsx';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/organizations/uni-tunis']}>
      <Routes>
        <Route
          path="/organizations/:slug"
          element={<OrganizationDetailPage />}
        />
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
  organizationType: 'UNIVERSITY' as const,
  logoUrl: null,
  defaultLocale: 'fr' as const,
  translations: [
    {
      locale: 'fr' as const,
      name: 'University of Tunis',
      description: 'A public university.',
    },
  ],
  status: 'PUBLISHED' as const,
  publishedAt: '2026-01-01T00:00:00.000Z',
};

describe('OrganizationDetailPage', () => {
  beforeEach(() => {
    getPublicOrganizationMock.mockReset();
    listPublicProgramsMock.mockReset();
  });

  it('renders organization and published programs', async () => {
    getPublicOrganizationMock.mockResolvedValue(org);
    listPublicProgramsMock.mockResolvedValue({
      data: [
        {
          id: 'prog-1',
          organizationId: 'org-1',
          organizationSlug: 'uni-tunis',
          slug: 'cs-bsc',
          title: 'Computer Science',
          description: 'Learn CS.',
          field: 'Computer Science',
          level: 'Bachelor',
          degree: 'BSc',
          eligibilityCriteria: 'Bac',
          applicationDeadline: '2026-12-01T00:00:00.000Z',
          tuitionFeeAmount: '1000.00',
          tuitionFeeCurrency: 'TND',
          teachingLanguage: 'French',
          defaultLocale: 'fr',
          isOpen: true,
          publishedAt: '2026-01-01T00:00:00.000Z',
          translations: [],
        },
      ],
      total: 1,
      limit: 50,
      offset: 0,
    });

    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'University of Tunis' })
      ).toBeTruthy();
    });
    expect(screen.getByText('Computer Science')).toBeTruthy();
    expect(screen.getByText('Open')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /Computer Science/i })
        .getAttribute('href')
    ).toBe('/organizations/uni-tunis/programs/cs-bsc');
  });

  it('renders error state', async () => {
    getPublicOrganizationMock.mockRejectedValue(new Error('Not found'));
    listPublicProgramsMock.mockResolvedValue({
      data: [],
      total: 0,
      limit: 50,
      offset: 0,
    });
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Not found');
    });
  });
});
