import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import type {
  DuplicateSeverity,
  VerificationEvidenceSlot,
} from '@prisma/client';
import {
  MAX_REJECTION_REASON_DETAIL_LENGTH,
  VERIFICATION_REJECTION_CATEGORIES,
  type VerificationRejectionCategory,
  type VerificationState,
} from '../verification-request.domain.js';

/** Shared evidence-slot body for create and resubmit. */
export class VerificationRequestEvidenceDto {
  @ApiProperty({
    description: 'Upload id of the identity document.',
    example: 'uuid',
  })
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  identityUploadId: string;

  @ApiProperty({ description: 'Upload id of the diploma.', example: 'uuid' })
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  diplomaUploadId: string;
}

/** POST /verification/requests */
export class CreateVerificationRequestDto extends VerificationRequestEvidenceDto {}

/** POST /verification/requests/:id/submit */
export class SubmitVerificationRequestDto extends VerificationRequestEvidenceDto {}

/** Safe representation returned by both verification endpoints. */
export class VerificationRequestResponseDto {
  @ApiProperty({ description: 'Request identifier.', example: 'uuid' })
  id: string;

  @ApiProperty({
    description: 'Stable audit correlation identifier.',
    example: 'uuid',
  })
  correlationId: string;

  @ApiProperty({ description: 'Owning student account id.', example: 'uuid' })
  studentId: string;

  @ApiProperty({
    description: 'Persisted state key from the verification state machine.',
    enum: ['pending', 'approved', 'rejected', 'exhausted'],
  })
  state: VerificationState;

  @ApiProperty({
    description: 'Descriptive label from the verification state machine.',
    example: 'pending - awaiting review',
  })
  stateLabel: string;

  @ApiProperty({ description: 'Current submission count.', example: 1 })
  attemptCount: number;

  @ApiProperty({ description: 'Identity document upload id.', example: 'uuid' })
  identityUploadId: string;

  @ApiProperty({ description: 'Diploma upload id.', example: 'uuid' })
  diplomaUploadId: string;

  @ApiProperty({
    description: 'Creation timestamp.',
    example: '2026-11-25T12:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp.',
    example: '2026-11-25T12:00:00.000Z',
  })
  updatedAt: Date;
}

/** Structured rejection reason: category plus reviewer-authored detail. */
export class VerificationRejectionReasonDto {
  @ApiProperty({ enum: VERIFICATION_REJECTION_CATEGORIES })
  @IsString()
  @IsIn(VERIFICATION_REJECTION_CATEGORIES)
  category: VerificationRejectionCategory;

  @ApiProperty({
    description: 'Specific explanation supplied by the reviewer.',
    maxLength: MAX_REJECTION_REASON_DETAIL_LENGTH,
  })
  @IsString()
  @Matches(/\S/, { message: 'detail must contain non-whitespace text' })
  @MaxLength(MAX_REJECTION_REASON_DETAIL_LENGTH)
  detail: string;
}

/** Student-facing flag: the matched upload id is intentionally omitted. */
export class StudentVerificationDuplicateFlagDto {
  @ApiProperty({ enum: ['IDENTITY', 'DIPLOMA'] })
  slot: VerificationEvidenceSlot;

  @ApiProperty({ enum: ['WARNING'] })
  severity: DuplicateSeverity;

  @ApiProperty({ example: '2026-11-25T14:00:00.000Z' })
  createdAt: Date;
}

/** Immutable evidence row exposed to its owning student. */
export class StudentVerificationEvidenceDto {
  @ApiProperty({ example: 1 })
  attemptNumber: number;

  @ApiProperty({ enum: ['IDENTITY', 'DIPLOMA'] })
  slot: VerificationEvidenceSlot;

  @ApiProperty({
    description: 'Upload id used in this attempt.',
    example: 'uuid',
  })
  uploadId: string;

  @ApiProperty({ example: '2026-11-25T12:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: [StudentVerificationDuplicateFlagDto] })
  flags: StudentVerificationDuplicateFlagDto[];
}

/** GET /verification/requests/me/status response. */
export class VerificationStatusResponseDto extends VerificationRequestResponseDto {
  @ApiProperty({ type: [StudentVerificationEvidenceDto] })
  evidence: StudentVerificationEvidenceDto[];

  @ApiProperty({
    type: VerificationRejectionReasonDto,
    nullable: true,
    description: 'Present only when the latest request is rejected.',
  })
  rejectionReason: VerificationRejectionReasonDto | null;
}
