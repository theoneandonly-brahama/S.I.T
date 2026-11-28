import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listPublicScholarshipsMock = vi.hoisted(() => vi.fn());
const listPublicAlternanceOffersMock = vi.hoisted(() => vi.fn());
const loadSessionMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return {
    ...actual,
    listPublicScholarships: listPublicScholarshipsMock,
    listPublicAlternanceOffers: listPublicAlternanceOffersMock,
  };
});
vi.mock('../auth/session.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../auth/session.ts')>();
  return { ...actual, loadSession: loadSessionMock };
});
vi.mock('../hooks/useFavorites.ts', () => ({
  useFavorites: () => ({ isFavorite: () => false, toggle: vi.fn() }),
}));

import OpportunitiesPage from './OpportunitiesPage.tsx';

function renderPage(initial = '/opportunities') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="/opportunities" element={<OpportunitiesPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('OpportunitiesPage', () => {
  beforeEach(() => {
    listPublicScholarshipsMock.mockReset();
    listPublicAlternanceOffersMock.mockReset();
    loadSessionMock.mockReset();
    loadSessionMock.mockReturnValue({
      account: { role: 'STUDENT' },
      tokens: { accessToken: 't' },
    });
    listPublicScholarshipsMock.mockResolvedValue({
      data: [
        {
          id: 's1',
          slug: 's1',
          organizationSlug: 'org',
          translations: [],
          title: 'Scholarship 1',
          description: 'Desc',
          closingDate: '2027-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      limit: 12,
      offset: 0,
    });
    listPublicAlternanceOffersMock.mockResolvedValue({
      data: [
        {
          id: 'o1',
          slug: 'o1',
          organizationSlug: 'org',
          contractType: 'APPRENTICESHIP',
          location: 'Tunis',
          translations: [],
          title: 'Offer 1',
          description: 'Desc',
          startDate: '2027-01-01T00:00:00.000Z',
        },
      ],
      total: 1,
      limit: 12,
      offset: 0,
    });
  });

  it('renders scholarships tab by default', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Scholarship 1')).toBeTruthy();
    });
    expect(listPublicScholarshipsMock).toHaveBeenCalled();
  });

  it('switches to offers tab', async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('Scholarship 1')).toBeTruthy();
    });
    fireEvent.click(
      screen.getByRole('button', {
        name: /Alternance offers|Offres d'alternance|عروض التناوب/i,
      })
    );
    await waitFor(() => {
      expect(screen.getByText('Offer 1')).toBeTruthy();
    });
    expect(listPublicAlternanceOffersMock).toHaveBeenCalled();
  });
});
