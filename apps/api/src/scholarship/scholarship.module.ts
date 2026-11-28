import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { TokenModule } from '../auth/token.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { OrganizationScholarshipController } from './organization-scholarship.controller.js';
import { PublicScholarshipController } from './public-scholarship.controller.js';
import { ScholarshipController } from './scholarship.controller.js';
import { ScholarshipService } from './scholarship.service.js';

@Module({
  imports: [
    PrismaModule,
    AccountModule,
    TokenModule,
    AuditModule,
    OrganizationModule,
  ],
  controllers: [
    ScholarshipController,
    OrganizationScholarshipController,
    PublicScholarshipController,
  ],
  providers: [ScholarshipService],
  exports: [ScholarshipService],
})
export class ScholarshipModule {}
