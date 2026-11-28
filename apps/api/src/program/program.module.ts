import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { TokenModule } from '../auth/token.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { ProgramController } from './program.controller.js';
import { ProgramService } from './program.service.js';
import { PublicProgramController } from './public-program.controller.js';
import { PublicProgramSearchController } from './public-program-search.controller.js';

@Module({
  imports: [
    PrismaModule,
    AccountModule,
    TokenModule,
    AuditModule,
    OrganizationModule,
  ],
  controllers: [
    ProgramController,
    PublicProgramController,
    PublicProgramSearchController,
  ],
  providers: [ProgramService],
  exports: [ProgramService],
})
export class ProgramModule {}
