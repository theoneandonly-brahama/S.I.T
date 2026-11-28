import { Injectable } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { MailMessage, MailTransport } from './mail-contract.js';

/**
 * SMTP adapter for the outgoing mail boundary. Credentials are read from the
 * environment when the adapter is constructed and are never logged or exposed
 * through a response.
 */
@Injectable()
export class SmtpMailTransport implements MailTransport {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor() {
    this.from = process.env.MAIL_FROM || 'no-reply@studyintunisia.local';
    this.transporter = createTransport({
      host: process.env.SMTP_HOST || '127.0.0.1',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      ...(process.env.SMTP_USER
        ? {
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASSWORD ?? '',
            },
          }
        : {}),
    });
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    });
  }
}
