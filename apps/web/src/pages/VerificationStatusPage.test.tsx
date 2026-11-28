import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const statusMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return { ...actual, getMyVerificationStatus: statusMock };
});

vi.mock('../hooks/useRequireSession.ts', () => ({
  useRequireSession: () => ({
    account: { id: 'student-1', email: 'student@example.com' },
    tokens: { accessToken: 'access-token', refreshToken: 'refresh-token' },
  }),
}));

import { ApiError } from '../api/client.ts';
import VerificationStatusPage from './VerificationStatusPage.tsx';

function LocationProbe() {
  const location = useLocation();
  return (
    <div>
      <p>path:{location.pathname}</p>
      <p data-testid="state">{JSON.stringify(location.state ?? {})}</p>
    </div>
  );
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/verification/status']}>
      <Routes>
        <Route
          path="/verification/status"
          element={<VerificationStatusPage />}
        />
        <Route path="/verification/submit" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  );
}

const baseStatus = {
  id: 'request-1',
  correlationId: 'corr-1',
  studentId: 'student-1',
  state: 'rejected' as const,
  stateLabel: 'rejected - attempt 1 or 2',
  attemptCount: 1,
  identityUploadId: 'identity-1',
  diplomaUploadId: 'diploma-1',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-25T11:00:00.000Z',
  rejectionReason: {
    category: 'DOCUMENT_QUALITY',
    detail: 'Unreadable scan.',
  },
  evidence: [
    {
      attemptNumber: 1,
      slot: 'IDENTITY' as const,
      uploadId: 'identity-1',
      createdAt: '2026-11-25T10:00:00.000Z',
      flags: [],
    },
    {
      attemptNumber: 1,
      slot: 'DIPLOMA' as const,
      uploadId: 'diploma-1',
      createdAt: '2026-11-25T10:00:01.000Z',
      flags: [],
    },
  ],
};

describe('VerificationStatusPage', () => {
  beforeEach(() => {
    statusMock.mockReset();
  });

  it('treats a 404 as a valid no-request state', async () => {
    statusMock.mockRejectedValueOnce(new ApiError(404, ['Not found.']));
    renderPage();

    expect(
      await screen.findByText(/no verification request yet/i)
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /start verification/i })
    );
    expect(
      await screen.findByText(/path:\/verification\/submit/i)
    ).toBeTruthy();
  });

  it('carries request id and latest evidence into resubmission', async () => {
    statusMock.mockResolvedValueOnce(baseStatus);
    renderPage();

    fireEvent.click(
      await screen.findByRole('button', { name: /resubmit evidence/i })
    );
    await waitFor(() => {
      expect(screen.getByTestId('state').textContent).toContain(
        '"requestId":"request-1"'
      );
    });
    expect(screen.getByTestId('state').textContent).toContain(
      '"identityUploadId":"identity-1"'
    );
    expect(screen.getByTestId('state').textContent).toContain(
      '"correlationId":"corr-1"'
    );
  });
});
