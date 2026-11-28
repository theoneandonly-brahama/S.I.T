import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module.js';
import { TokenModule } from '../auth/token.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { RecommendationController } from './recommendation.controller.js';
import { RecommendationService } from './recommendation.service.js';

@Module({
  imports: [PrismaModule, AccountModule, TokenModule],
  controllers: [RecommendationController],
  providers: [RecommendationService],
})
export class RecommendationModule {}
