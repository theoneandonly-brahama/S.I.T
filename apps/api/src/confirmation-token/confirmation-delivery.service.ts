import { Inject, Injectable } from '@nestjs/common';
import { MailCarrierService } from '../mail/mail-carrier.service.js';

/**
 * ConfirmationDeliveryService is the seam between token issuance and the
 * outgoing mail boundary.
 *
 * The carrier chooses the transport: a local sink in development and tests,
 * or SMTP in production. The carrier contains delivery failures, so
 * registration and resend keep their uniform responses whether or not an
 * account exists.
 */
@Injectable()
export class ConfirmationDeliveryService {
  private readonly confirmationUrl: URL;

  constructor(
    @Inject(MailCarrierService)
    private readonly mailCarrier: MailCarrierService
  ) {
    this.confirmationUrl = buildConfirmationUrl();
  }

  async deliver(email: string, token: string): Promise<void> {
    const link = new URL(this.confirmationUrl);
    link.searchParams.set('token', token);

    await this.mailCarrier.send({
      to: email,
      subject: 'Confirm your S.I.T account',
      text: [
        `Confirm your S.I.T account: ${link.toString()}`,
        '',
        `If the link does not work, use this token: ${token}`,
        'If you did not create this account, ignore this message.',
      ].join('\n'),
    });
  }
}

/**
 * Production mail must carry an actionable link, not only a raw token. The
 * base is resolved once from PUBLIC_WEB_URL; an invalid value falls back to
 * the local Compose web origin rather than preventing the API from starting.
 */
function buildConfirmationUrl(): URL {
  const fallback = 'http://127.0.0.1:8080/confirm-email';
  const configured = process.env.PUBLIC_WEB_URL?.trim();

  if (!configured) {
    return new URL(fallback);
  }

  try {
    return new URL('/confirm-email', new URL(configured).origin);
  } catch {
    return new URL(fallback);
  }
}
