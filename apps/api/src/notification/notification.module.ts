import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AccountModule } from '../account/account.module.js';
import { TokenModule } from '../auth/token.module.js';
import { MailModule } from '../mail/mail.module.js';
import { VerificationNotificationService } from './verification-notification.service.js';
import { VerificationNotificationController } from './verification-notification.controller.js';

@Module({
  // AccountModule and TokenModule supply JwtAuthGuard dependencies; MailModule
  // supplies the strict outbound boundary used only by decision messages.
  imports: [PrismaModule, AccountModule, TokenModule, MailModule],
  controllers: [VerificationNotificationController],
  providers: [VerificationNotificationService],
  exports: [VerificationNotificationService],
})
export class NotificationModule {}
