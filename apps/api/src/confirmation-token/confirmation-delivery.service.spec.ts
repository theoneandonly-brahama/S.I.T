import { describe, expect, it, vi } from 'vitest';
import { ConfirmationDeliveryService } from './confirmation-delivery.service.js';
import { MailCarrierService } from '../mail/mail-carrier.service.js';

describe('ConfirmationDeliveryService', () => {
  it('sends an actionable confirmation link through the mail carrier', async () => {
    const send = vi.fn();
    const carrier = { send } as unknown as MailCarrierService;
    const service = new ConfirmationDeliveryService(carrier);

    await service.deliver('student@example.com', 'secret-token');

    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      to: 'student@example.com',
      subject: 'Confirm your S.I.T account',
      text: expect.stringContaining(
        'http://127.0.0.1:8080/confirm-email?token=secret-token'
      ),
    });
    expect(send.mock.calls[0][0].text).toContain(
      'If you did not create this account, ignore this message.'
    );
  });

  it('uses PUBLIC_WEB_URL as the confirmation link origin', async () => {
    const previous = process.env.PUBLIC_WEB_URL;
    process.env.PUBLIC_WEB_URL = 'https://sit.example/demo/';

    try {
      const send = vi.fn();
      const carrier = { send } as unknown as MailCarrierService;
      const service = new ConfirmationDeliveryService(carrier);

      await service.deliver('student@example.com', 'secret-token');

      expect(send.mock.calls[0][0].text).toContain(
        'https://sit.example/confirm-email?token=secret-token'
      );
    } finally {
      if (previous === undefined) {
        delete process.env.PUBLIC_WEB_URL;
      } else {
        process.env.PUBLIC_WEB_URL = previous;
      }
    }
  });

  it('falls back to the local origin when PUBLIC_WEB_URL is invalid', async () => {
    const previous = process.env.PUBLIC_WEB_URL;
    process.env.PUBLIC_WEB_URL = 'not a url';

    try {
      const send = vi.fn();
      const carrier = { send } as unknown as MailCarrierService;
      const service = new ConfirmationDeliveryService(carrier);

      await service.deliver('student@example.com', 'secret-token');

      expect(send.mock.calls[0][0].text).toContain(
        'http://127.0.0.1:8080/confirm-email?token=secret-token'
      );
    } finally {
      if (previous === undefined) {
        delete process.env.PUBLIC_WEB_URL;
      } else {
        process.env.PUBLIC_WEB_URL = previous;
      }
    }
  });

  it('leaves delivery failure policy to the carrier', async () => {
    const carrier = {
      send: vi.fn().mockRejectedValue(new Error('offline')),
    } as unknown as MailCarrierService;
    const service = new ConfirmationDeliveryService(carrier);

    await expect(
      service.deliver('student@example.com', 'secret-token')
    ).rejects.toThrow('offline');
  });
});
