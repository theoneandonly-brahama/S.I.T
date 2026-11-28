import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, ValidateNested } from 'class-validator';
import type {
  DuplicateSeverity,
  VerificationEvidenceSlot,
} from '@prisma/client';
import {
  VERIFICATION_DECISIONS,
  type VerificationDecision,
} from '../verification-request.domain.js';
import {
  VerificationRejectionReasonDto,
  VerificationRequestResponseDto,
} from './verification-request.dto.js';

/** POST /verification/review/:id/decision — reason is required on rejection. */
export class ReviewDecisionDto {
  @ApiProperty({ enum: VERIFICATION_DECISIONS })
  @IsString()
  @IsIn(VERIFICATION_DECISIONS)
  decision: VerificationDecision;

  @ApiProperty({
    type: VerificationRejectionReasonDto,
    required: false,
    description: 'Required when decision is rejected; forbidden on approval.',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => VerificationRejectionReasonDto)
  reason?: VerificationRejectionReasonDto;
}

/** Full flag detail: reviewers may need the compared upload identifier. */
export class ReviewDuplicateFlagDto {
  @ApiProperty({ enum: ['IDENTITY', 'DIPLOMA'] })
  slot: VerificationEvidenceSlot;

  @ApiProperty({ enum: ['WARNING'] })
  severity: DuplicateSeverity;

  @ApiProperty({ description: 'Compared upload id.', example: 'uuid' })
  matchedUploadId: string;

  @ApiProperty({ example: '2026-11-25T14:00:00.000Z' })
  createdAt: Date;
}

/** Immutable evidence row in a reviewer queue item. */
export class ReviewEvidenceDto {
  @ApiProperty({ example: 1 })
  attemptNumber: number;

  @ApiProperty({ enum: ['IDENTITY', 'DIPLOMA'] })
  slot: VerificationEvidenceSlot;

  @ApiProperty({ example: 'uuid' })
  uploadId: string;

  @ApiProperty({
    description: 'Original filename shown in the reviewer preview.',
    example: 'identity-card.png',
  })
  originalName: string;

  @ApiProperty({ example: 'image/png' })
  mimeType: string;

  @ApiProperty({ description: 'Upload size in bytes.', example: 2048 })
  size: number;

  @ApiProperty({ example: '2026-11-25T12:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: [ReviewDuplicateFlagDto] })
  flags: ReviewDuplicateFlagDto[];
}

/** GET /verification/review/queue item. */
export class VerificationReviewQueueItemDto extends VerificationRequestResponseDto {
  @ApiProperty({ type: [ReviewEvidenceDto] })
  evidence: ReviewEvidenceDto[];
}
