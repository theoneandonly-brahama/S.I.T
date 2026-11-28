import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VerificationReviewQueueItem } from '@sit/contract';

const decideMock = vi.hoisted(() => vi.fn());

vi.mock('../../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client.ts')>();
  return { ...actual, decideVerification: decideMock };
});

vi.mock('../../hooks/useRequireSession.ts', () => ({
  useRequireSession: () => ({
    account: { id: 'reviewer-1', email: 'review@example.com' },
    tokens: { accessToken: 'access-token', refreshToken: 'refresh-token' },
  }),
}));

import ReviewDecisionPanel from './ReviewDecisionPanel.tsx';

const item: VerificationReviewQueueItem = {
  id: 'request-1',
  correlationId: 'corr-1',
  studentId: 'student-1',
  state: 'pending',
  stateLabel: 'pending - awaiting review',
  attemptCount: 1,
  identityUploadId: 'identity-1',
  diplomaUploadId: 'diploma-1',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-25T10:00:00.000Z',
  evidence: [
    {
      attemptNumber: 1,
      slot: 'IDENTITY',
      uploadId: 'identity-1',
      originalName: 'identity.png',
      mimeType: 'image/png',
      size: 100,
      createdAt: '2026-11-25T10:00:00.000Z',
      flags: [
        {
          slot: 'IDENTITY',
          severity: 'WARNING',
          matchedUploadId: 'other-account-upload',
          createdAt: '2026-11-25T10:00:01.000Z',
        },
      ],
    },
  ],
};

describe('ReviewDecisionPanel', () => {
  beforeEach(() => {
    decideMock.mockReset();
  });

  it('shows full reviewer flag detail', () => {
    render(<ReviewDecisionPanel item={item} onDecided={vi.fn()} />);
    expect(screen.getByText(/other-account-upload/i)).toBeTruthy();
  });

  it('opens reviewer evidence in a centred document preview', () => {
    render(<ReviewDecisionPanel item={item} onDecided={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /view document/i }));

    const dialog = screen.getByRole('dialog', { name: /identity\.png/i });
    expect(dialog.className).toContain('m-auto');
    expect(screen.getAllByText(/identity\.png/i).length).toBeGreaterThan(0);
  });

  it('centres the decision confirmation dialog', () => {
    render(<ReviewDecisionPanel item={item} onDecided={vi.fn()} />);

    fireEvent.click(screen.getByLabelText(/^approve$/i));
    fireEvent.click(
      screen.getByRole('button', { name: /continue to confirmation/i })
    );

    const dialog = screen.getByRole('dialog', { name: /confirm approval/i });
    expect(dialog.className).toContain('m-auto');
  });

  it('approves without sending a reason', async () => {
    const onDecided = vi.fn();
    decideMock.mockResolvedValueOnce({});
    render(<ReviewDecisionPanel item={item} onDecided={onDecided} />);

    fireEvent.click(screen.getByLabelText(/^approve$/i));
    fireEvent.click(
      screen.getByRole('button', { name: /continue to confirmation/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /approve request/i }));

    await waitFor(() => {
      expect(decideMock).toHaveBeenCalledWith('access-token', 'request-1', {
        decision: 'approved',
      });
    });
    await waitFor(() => expect(onDecided).toHaveBeenCalledTimes(1));
  });

  it('requires a category and detail before rejecting', async () => {
    render(<ReviewDecisionPanel item={item} onDecided={vi.fn()} />);

    fireEvent.click(screen.getByLabelText(/^reject$/i));
    fireEvent.click(
      screen.getByRole('button', { name: /continue to confirmation/i })
    );

    expect(
      await screen.findByText(/choose a rejection category/i)
    ).toBeTruthy();
    expect(screen.getByText(/enter a rejection detail/i)).toBeTruthy();
    expect(decideMock).not.toHaveBeenCalled();
  });

  it('sends the structured reason on rejection', async () => {
    const onDecided = vi.fn();
    decideMock.mockResolvedValueOnce({});
    render(<ReviewDecisionPanel item={item} onDecided={onDecided} />);

    fireEvent.click(screen.getByLabelText(/^reject$/i));
    fireEvent.change(screen.getByLabelText(/rejection category/i), {
      target: { value: 'DOCUMENT_QUALITY' },
    });
    fireEvent.change(screen.getByLabelText(/rejection detail/i), {
      target: { value: '  Scan is unreadable.  ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /continue to confirmation/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /reject request/i }));

    await waitFor(() => {
      expect(decideMock).toHaveBeenCalledWith('access-token', 'request-1', {
        decision: 'rejected',
        reason: {
          category: 'DOCUMENT_QUALITY',
          detail: 'Scan is unreadable.',
        },
      });
    });
    await waitFor(() => expect(onDecided).toHaveBeenCalledTimes(1));
  });
});
