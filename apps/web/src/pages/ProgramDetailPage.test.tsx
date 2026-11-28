import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getPublicProgramMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return { ...actual, getPublicProgram: getPublicProgramMock };
});

import ProgramDetailPage from './ProgramDetailPage.tsx';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/organizations/uni-tunis/programs/cs-bsc']}>
      <Routes>
        <Route
          path="/organizations/:slug/programs/:programSlug"
          element={<ProgramDetailPage />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProgramDetailPage', () => {
  beforeEach(() => {
    getPublicProgramMock.mockReset();
  });

  it('renders program details and translations', async () => {
    getPublicProgramMock.mockResolvedValue({
      id: 'prog-1',
      organizationId: 'org-1',
      organizationSlug: 'uni-tunis',
      slug: 'cs-bsc',
      title: 'Computer Science',
      description: 'Learn CS.',
      field: 'Computer Science',
      level: 'Bachelor',
      degree: 'BSc',
      eligibilityCriteria: 'Baccalaureate required',
      applicationDeadline: '2026-12-01T00:00:00.000Z',
      tuitionFeeAmount: '1000.00',
      tuitionFeeCurrency: 'TND',
      teachingLanguage: 'French',
      defaultLocale: 'fr',
      isOpen: true,
      publishedAt: '2026-01-01T00:00:00.000Z',
      translations: [
        {
          locale: 'fr',
          title: 'Informatique',
          description: 'Apprendre l informatique.',
          field: 'Informatique',
          level: 'Licence',
          degree: 'Licence',
          eligibilityCriteria: 'Bac requis',
        },
      ],
    });

    renderPage();
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Computer Science' })
      ).toBeTruthy();
    });
    expect(screen.getByText('Applications open')).toBeTruthy();
    expect(screen.getByText('Baccalaureate required')).toBeTruthy();
    expect(screen.getByText('Informatique')).toBeTruthy();
    expect(screen.getAllByText('FR').length).toBeGreaterThan(0);
  });

  it('renders error state', async () => {
    getPublicProgramMock.mockRejectedValue(new Error('Missing'));
    renderPage();
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Missing');
    });
  });
});
