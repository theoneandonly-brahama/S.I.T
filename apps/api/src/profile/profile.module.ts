import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AccountModule } from '../account/account.module.js';
import { TokenModule } from '../auth/token.module.js';
import { UploadModule } from '../upload/upload.module.js';
import { ProfileService } from './profile.service.js';
import { ProfileController } from './profile.controller.js';

@Module({
  // AccountModule supplies AccountService and TokenModule supplies
  // TokenService for JwtAuthGuard instead of the whole AuthModule.
  // UploadModule owns the upload table and exports the narrow ownership query;
  // it does not import ProfileModule, so the graph stays acyclic.
  imports: [PrismaModule, AccountModule, TokenModule, UploadModule],
  controllers: [ProfileController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
