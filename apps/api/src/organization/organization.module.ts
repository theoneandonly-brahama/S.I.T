import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { TokenModule } from '../auth/token.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { MailModule } from '../mail/mail.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { UploadModule } from '../upload/upload.module.js';
import { OrganizationAuthorizationService } from './organization-authorization.service.js';
import { OrganizationController } from './organization.controller.js';
import { OrganizationInvitationAcceptController } from './organization-invitation-accept.controller.js';
import { OrganizationInvitationController } from './organization-invitation.controller.js';
import { OrganizationInvitationService } from './organization-invitation.service.js';
import { OrganizationMembershipController } from './organization-membership.controller.js';
import { OrganizationMembershipService } from './organization-membership.service.js';
import { PublicOrganizationController } from './public-organization.controller.js';
import { OrganizationService } from './organization.service.js';

@Module({
  imports: [
    PrismaModule,
    UploadModule,
    StorageModule,
    AccountModule,
    TokenModule,
    AuditModule,
    MailModule,
  ],
  controllers: [
    OrganizationController,
    OrganizationMembershipController,
    OrganizationInvitationController,
    OrganizationInvitationAcceptController,
    PublicOrganizationController,
  ],
  providers: [
    OrganizationService,
    OrganizationMembershipService,
    OrganizationInvitationService,
    OrganizationAuthorizationService,
    RolesGuard,
  ],
  exports: [
    OrganizationService,
    OrganizationMembershipService,
    OrganizationInvitationService,
    OrganizationAuthorizationService,
  ],
})
export class OrganizationModule {}
