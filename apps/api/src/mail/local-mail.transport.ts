import { Injectable } from '@nestjs/common';
import { MailMessage, MailTransport } from './mail-contract.js';

/**
 * In-memory transport for development and tests. Messages are captured rather
 * than printed, so tokens and addresses never enter the log stream.
 */
@Injectable()
export class LocalMailTransport implements MailTransport {
  private readonly captured: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.captured.push({ ...message });
  }

  /** Returns a copy of the captured messages for assertions. */
  messages(): readonly MailMessage[] {
    return this.captured.map((message) => ({ ...message }));
  }

  clear(): void {
    this.captured.length = 0;
  }
}
