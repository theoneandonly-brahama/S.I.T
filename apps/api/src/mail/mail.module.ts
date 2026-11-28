import { Module } from '@nestjs/common';
import { LocalMailTransport } from './local-mail.transport.js';
import { SmtpMailTransport } from './smtp-mail.transport.js';
import { MailCarrierService } from './mail-carrier.service.js';

@Module({
  providers: [LocalMailTransport, SmtpMailTransport, MailCarrierService],
  exports: [MailCarrierService, LocalMailTransport],
})
export class MailModule {}
