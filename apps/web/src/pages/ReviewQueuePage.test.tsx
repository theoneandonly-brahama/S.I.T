import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VerificationReviewQueueItem } from '@sit/contract';

const queueMock = vi.hoisted(() => vi.fn());
const sessionState = vi.hoisted(() => ({ role: 'SUB_ADMINISTRATOR' }));

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return { ...actual, getVerificationReviewQueue: queueMock };
});

vi.mock('../hooks/useRequireSession.ts', () => ({
  useRequireSession: () => ({
    account: {
      id: 'reviewer-1',
      email: 'review@example.com',
      role: sessionState.role,
    },
    tokens: { accessToken: 'access-token', refreshToken: 'refresh-token' },
  }),
}));

import ReviewQueuePage from './ReviewQueuePage.tsx';

const item = (overrides: Partial<VerificationReviewQueueItem> = {}) => ({
  id: 'request-1',
  correlationId: 'corr-1',
  studentId: 'student-1',
  state: 'pending' as const,
  stateLabel: 'pending - awaiting review',
  attemptCount: 1,
  identityUploadId: 'identity-1',
  diplomaUploadId: 'diploma-1',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-25T10:00:00.000Z',
  evidence: [],
  ...overrides,
});

function renderPage() {
  render(
    <MemoryRouter>
      <ReviewQueuePage />
    </MemoryRouter>
  );
}

describe('ReviewQueuePage', () => {
  beforeEach(() => {
    queueMock.mockReset();
    sessionState.role = 'SUB_ADMINISTRATOR';
  });

  it('hides the queue and skips the API for other roles', () => {
    sessionState.role = 'STUDENT';
    renderPage();

    expect(screen.getByText(/authorized reviewers/i)).toBeTruthy();
    expect(queueMock).not.toHaveBeenCalled();
  });

  it('disables self-review while allowing another request', async () => {
    queueMock.mockResolvedValueOnce([
      item(),
      item({ id: 'request-2', studentId: 'reviewer-1' }),
    ]);
    renderPage();

    const selfButton = await screen.findByRole('button', {
      name: /self-review blocked/i,
    });
    expect((selfButton as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getAllByRole('button', { name: /^review request/i }).length
    ).toBeGreaterThan(0);
  });
});
