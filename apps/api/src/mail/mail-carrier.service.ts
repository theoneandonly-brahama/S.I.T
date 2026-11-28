import { Injectable, Logger } from '@nestjs/common';
import { LocalMailTransport } from './local-mail.transport.js';
import { SmtpMailTransport } from './smtp-mail.transport.js';
import { MailMessage, MailTransport } from './mail-contract.js';

/**
 * Single outgoing mail boundary. The transport is chosen once at construction
 * from MAIL_TRANSPORT; local is the default so no provider is required to run
 * the prototype.
 *
 * Delivery failures are swallowed and logged generically. Callers such as
 * registration and confirmation resend must keep their uniform responses, so
 * a provider failure must not become an account-enumeration signal.
 */
@Injectable()
export class MailCarrierService {
  private readonly logger = new Logger(MailCarrierService.name);
  private readonly transport: MailTransport;

  constructor(local: LocalMailTransport, smtp: SmtpMailTransport) {
    this.transport = process.env.MAIL_TRANSPORT === 'smtp' ? smtp : local;
  }

  async send(message: MailMessage): Promise<void> {
    try {
      await this.deliver(message);
    } catch {
      this.logger.warn(
        'Mail delivery is not configured; the message was not sent.'
      );
    }
  }

  /**
   * Decision mail must be observable by its caller so a failed send can roll
   * the decision back. The generic path above remains intentionally quiet for
   * account flows that must not leak delivery state.
   */
  async sendStrict(message: MailMessage): Promise<void> {
    await this.deliver(message);
  }

  private deliver(message: MailMessage): Promise<void> {
    return this.transport.send(message);
  }
}
