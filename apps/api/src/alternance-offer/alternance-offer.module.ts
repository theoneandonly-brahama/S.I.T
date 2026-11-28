import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { TokenModule } from '../auth/token.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AlternanceOfferController } from './alternance-offer.controller.js';
import { AlternanceOfferService } from './alternance-offer.service.js';
import { PublicAlternanceOfferController } from './public-alternance-offer.controller.js';

@Module({
  imports: [
    PrismaModule,
    AccountModule,
    TokenModule,
    AuditModule,
    OrganizationModule,
  ],
  controllers: [AlternanceOfferController, PublicAlternanceOfferController],
  providers: [AlternanceOfferService],
  exports: [AlternanceOfferService],
})
export class AlternanceOfferModule {}
