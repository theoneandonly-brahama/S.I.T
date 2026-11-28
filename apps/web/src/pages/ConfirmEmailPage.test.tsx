import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const verifyMock = vi.hoisted(() => vi.fn());

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>();
  return {
    ...actual,
    verifyEmail: verifyMock,
  };
});

import { ApiError } from '../api/client.ts';
import ConfirmEmailPage from './ConfirmEmailPage';

function renderPage(url = '/confirm-email?token=confirm-token') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ConfirmEmailPage />
    </MemoryRouter>
  );
}

describe('ConfirmEmailPage', () => {
  beforeEach(() => {
    verifyMock.mockReset();
  });

  it('verifies the token from the link and offers sign-in', async () => {
    verifyMock.mockResolvedValue({ verified: true });

    renderPage();

    expect(
      await screen.findByRole('heading', { name: /email confirmed/i })
    ).toBeTruthy();
    expect(verifyMock).toHaveBeenCalledWith('confirm-token');
    expect(
      screen.getByRole('link', { name: /^sign in$/i }).getAttribute('href')
    ).toBe('/login');
  });

  it('explains a missing token without calling the API', async () => {
    renderPage('/confirm-email');

    expect(
      await screen.findByRole('heading', { name: /confirmation failed/i })
    ).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain(
      'missing its token'
    );
    expect(verifyMock).not.toHaveBeenCalled();
  });

  it('shows API validation messages when the token is rejected', async () => {
    verifyMock.mockRejectedValue(
      new ApiError(400, ['Confirmation token is invalid or expired.'])
    );

    renderPage();

    await waitFor(() => {
      expect(verifyMock).toHaveBeenCalledWith('confirm-token');
    });
    expect(screen.getByRole('alert').textContent).toContain(
      'Confirmation token is invalid or expired.'
    );
    expect(
      screen
        .getByRole('link', { name: /back to sign in/i })
        .getAttribute('href')
    ).toBe('/login');
  });
});
