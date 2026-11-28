import { afterEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';
import { LocalMailTransport } from './local-mail.transport.js';
import { MailCarrierService } from './mail-carrier.service.js';
import { SmtpMailTransport } from './smtp-mail.transport.js';

describe('MailCarrierService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('captures messages in the local sink by default', async () => {
    vi.stubEnv('MAIL_TRANSPORT', 'local');
    const local = new LocalMailTransport();
    const smtp = { send: vi.fn() } as unknown as SmtpMailTransport;
    const carrier = new MailCarrierService(local, smtp);

    await carrier.send({
      to: 'student@example.com',
      subject: 'Confirm',
      text: 'token-123',
    });

    expect(smtp.send).not.toHaveBeenCalled();
    expect(local.messages()).toEqual([
      {
        to: 'student@example.com',
        subject: 'Confirm',
        text: 'token-123',
      },
    ]);
  });

  it('uses the SMTP adapter when selected and hides delivery failures', async () => {
    vi.stubEnv('MAIL_TRANSPORT', 'smtp');
    const local = new LocalMailTransport();
    const smtp = {
      send: vi.fn().mockRejectedValue(new Error('provider offline')),
    } as unknown as SmtpMailTransport;
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const carrier = new MailCarrierService(local, smtp);

    await expect(
      carrier.send({
        to: 'student@example.com',
        subject: 'Confirm',
        text: 'token-123',
      })
    ).resolves.toBeUndefined();

    expect(smtp.send).toHaveBeenCalledTimes(1);
    expect(local.messages()).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    const logText = warn.mock.calls.flat().join(' ');
    expect(logText).not.toContain('student@example.com');
    expect(logText).not.toContain('token-123');
  });

  it('propagates delivery failures on the strict path', async () => {
    vi.stubEnv('MAIL_TRANSPORT', 'smtp');
    const local = new LocalMailTransport();
    const smtp = {
      send: vi.fn().mockRejectedValue(new Error('provider offline')),
    } as unknown as SmtpMailTransport;
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const carrier = new MailCarrierService(local, smtp);

    await expect(
      carrier.sendStrict({
        to: 'student@example.test',
        subject: 'Verification update',
        text: 'decision',
      })
    ).rejects.toThrow('provider offline');
    expect(warn).not.toHaveBeenCalled();
  });
});
