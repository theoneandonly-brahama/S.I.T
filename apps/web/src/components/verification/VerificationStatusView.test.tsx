import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { VerificationStatusResponse } from '@sit/contract';
import VerificationStatusView from './VerificationStatusView.tsx';

function status(
  overrides: Partial<VerificationStatusResponse> = {}
): VerificationStatusResponse {
  return {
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
    evidence: [],
    rejectionReason: {
      category: 'DOCUMENT_QUALITY',
      detail: 'The identity scan is unreadable.',
    },
    ...overrides,
  };
}

describe('VerificationStatusView', () => {
  it('shows the rejection reason and offers resubmission below the limit', () => {
    const onResubmit = vi.fn();
    render(
      <VerificationStatusView status={status()} onResubmit={onResubmit} />
    );

    expect(
      screen.getAllByText(/rejected - attempt 1 or 2/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Document quality/i)).toBeTruthy();
    expect(screen.getByText(/unreadable/i)).toBeTruthy();
    const button = screen.getByRole('button', { name: /resubmit evidence/i });
    fireEvent.click(button);
    expect(onResubmit).toHaveBeenCalledTimes(1);
  });

  it('suppresses resubmission and stale reason at the terminal state', () => {
    render(
      <VerificationStatusView
        status={status({
          state: 'exhausted',
          stateLabel: 'rejected - attempt 3, terminal',
          attemptCount: 3,
          rejectionReason: null,
        })}
        onResubmit={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: /resubmit evidence/i })
    ).toBeNull();
    expect(screen.getByText(/three-attempt limit/i)).toBeTruthy();
  });

  it('never renders a matched upload id in the student view', () => {
    const { container } = render(
      <VerificationStatusView
        status={status({
          evidence: [
            {
              attemptNumber: 1,
              slot: 'IDENTITY',
              uploadId: 'identity-1',
              createdAt: '2026-11-25T10:00:00.000Z',
              flags: [
                {
                  slot: 'IDENTITY',
                  severity: 'WARNING',
                  createdAt: '2026-11-25T10:00:01.000Z',
                },
              ],
            },
          ],
        })}
        onResubmit={vi.fn()}
      />
    );

    expect(container.textContent).not.toMatch(/matched upload/i);
    expect(screen.getByText(/advisory warning flag/i)).toBeTruthy();
  });
});
