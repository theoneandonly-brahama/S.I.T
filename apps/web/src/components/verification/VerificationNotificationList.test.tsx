import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { VerificationNotificationResponse } from '@sit/contract';
import VerificationNotificationList from './VerificationNotificationList.tsx';

const notification: VerificationNotificationResponse = {
  id: 'notify-1',
  requestId: 'request-1',
  correlationId: 'corr-1',
  type: 'REJECTED',
  title: 'Verification update',
  body: 'Your evidence was rejected. Details are in your status page.',
  readAt: null,
  createdAt: '2026-11-25T12:00:00.000Z',
};

describe('VerificationNotificationList', () => {
  it('renders stored read state and a status link for students', () => {
    render(
      <MemoryRouter>
        <VerificationNotificationList
          notifications={[notification]}
          canOpenStatus
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/source of truth/i)).toBeTruthy();
    expect(screen.getByText(/Unread/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /view verification status/i })
    ).toBeTruthy();
  });

  it('omits the student-only link for other roles', () => {
    render(
      <MemoryRouter>
        <VerificationNotificationList
          notifications={[
            { ...notification, readAt: '2026-11-25T13:00:00.000Z' },
          ]}
          canOpenStatus={false}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/^Read$/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
