import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { UploadSignedAccessDto } from '../upload/dto/upload.dto.js';
import {
  VerificationReviewService,
  type VerificationReviewRow,
} from './verification-review.service.js';
import { toVerificationRequestResponse } from './verification.mapper.js';
import {
  ReviewDecisionDto,
  VerificationReviewQueueItemDto,
} from './dto/verification-review.dto.js';
import { VerificationRequestResponseDto } from './dto/verification-request.dto.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

/** Reviewer-only routes. Role and self-review checks are independent. */
@Controller('verification/review')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUB_ADMINISTRATOR, Role.SUPER_ADMINISTRATOR, Role.PLATFORM_STAFF)
export class VerificationReviewController {
  constructor(
    @Inject(VerificationReviewService)
    private readonly reviewService: VerificationReviewService
  ) {}

  @Get('queue')
  async queue(): Promise<VerificationReviewQueueItemDto[]> {
    const rows = await this.reviewService.queue();
    return rows.map((row) => this.toQueueItem(row));
  }

  @Get(':id/evidence/:uploadId/content')
  async evidenceContent(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('uploadId', new ParseUUIDPipe()) uploadId: string
  ): Promise<UploadSignedAccessDto> {
    return this.reviewService.evidenceAccess(user.sub, id, uploadId);
  }

  @Post(':id/decision')
  async decide(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReviewDecisionDto
  ): Promise<VerificationRequestResponseDto> {
    return toVerificationRequestResponse(
      await this.reviewService.decide(user.sub, id, dto.decision, dto.reason)
    );
  }

  private toQueueItem(
    row: VerificationReviewRow
  ): VerificationReviewQueueItemDto {
    return {
      ...toVerificationRequestResponse(row),
      evidence: row.evidence.map((entry) => ({
        attemptNumber: entry.attemptNumber,
        slot: entry.slot,
        uploadId: entry.uploadId,
        originalName: entry.upload.originalName,
        mimeType: entry.upload.mimeType,
        size: entry.upload.size,
        createdAt: entry.createdAt,
        flags: entry.flags.map((flag) => ({
          slot: flag.slot,
          severity: flag.severity,
          matchedUploadId: flag.matchedUploadId,
          createdAt: flag.createdAt,
        })),
      })),
    };
  }
}
