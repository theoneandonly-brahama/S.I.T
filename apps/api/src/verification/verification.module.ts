import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AccountModule } from '../account/account.module.js';
import { TokenModule } from '../auth/token.module.js';
import { UploadModule } from '../upload/upload.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { VerificationService } from './verification.service.js';
import { DuplicateDetectionService } from './duplicate-detection.service.js';
import { VerificationReviewService } from './verification-review.service.js';
import { VerificationController } from './verification.controller.js';
import { VerificationReviewController } from './verification-review.controller.js';

@Module({
  // AccountModule and TokenModule supply JwtAuthGuard dependencies without
  // importing AuthModule. UploadModule owns the evidence ownership query.
  imports: [
    PrismaModule,
    AuditModule,
    AccountModule,
    TokenModule,
    UploadModule,
    NotificationModule,
  ],
  controllers: [VerificationController, VerificationReviewController],
  providers: [
    VerificationService,
    DuplicateDetectionService,
    VerificationReviewService,
    RolesGuard,
  ],
  exports: [VerificationService],
})
export class VerificationModule {}
