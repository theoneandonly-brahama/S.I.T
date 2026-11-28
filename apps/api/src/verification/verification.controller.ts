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
import type { VerificationRequest } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import {
  VerificationService,
  type VerificationStatusRow,
} from './verification.service.js';
import {
  toVerificationRejectionReason,
  toVerificationRequestResponse,
} from './verification.mapper.js';
import {
  CreateVerificationRequestDto,
  SubmitVerificationRequestDto,
  VerificationRequestResponseDto,
  VerificationStatusResponseDto,
} from './dto/verification-request.dto.js';

interface RequestUser {
  sub: string;
  email: string;
}

/** Routes for creating and resubmitting the current student's request. */
@Controller('verification')
@UseGuards(JwtAuthGuard)
export class VerificationController {
  constructor(
    @Inject(VerificationService)
    private readonly verificationService: VerificationService
  ) {}

  @Post('requests')
  async create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateVerificationRequestDto
  ): Promise<VerificationRequestResponseDto> {
    return this.toResponse(
      await this.verificationService.create(user.sub, dto)
    );
  }

  @Post('requests/:id/submit')
  async submit(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SubmitVerificationRequestDto
  ): Promise<VerificationRequestResponseDto> {
    return this.toResponse(
      await this.verificationService.submit(user.sub, id, dto)
    );
  }

  @Get('requests/me/status')
  async status(
    @CurrentUser() user: RequestUser
  ): Promise<VerificationStatusResponseDto> {
    return this.toStatusResponse(
      await this.verificationService.getStatus(user.sub)
    );
  }

  private toStatusResponse(
    row: VerificationStatusRow
  ): VerificationStatusResponseDto {
    return {
      ...this.toResponse(row),
      evidence: row.evidence.map((entry) => ({
        attemptNumber: entry.attemptNumber,
        slot: entry.slot,
        uploadId: entry.uploadId,
        createdAt: entry.createdAt,
        flags: entry.flags.map((flag) => ({
          slot: flag.slot,
          severity: flag.severity,
          createdAt: flag.createdAt,
        })),
      })),
      rejectionReason: toVerificationRejectionReason(row),
    };
  }

  private toResponse(row: VerificationRequest): VerificationRequestResponseDto {
    return toVerificationRequestResponse(row);
  }
}
