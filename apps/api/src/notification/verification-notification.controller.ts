import {
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { VerificationNotification } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { VerificationNotificationService } from './verification-notification.service.js';
import {
  UnreadCountDto,
  VerificationNotificationDto,
} from './dto/verification-notification.dto.js';

interface RequestUser {
  sub: string;
}

/** Student's durable in-app decision messages. */
@Controller('verification/notifications')
@UseGuards(JwtAuthGuard)
export class VerificationNotificationController {
  constructor(
    @Inject(VerificationNotificationService)
    private readonly notifications: VerificationNotificationService
  ) {}

  @Get('me')
  async mine(
    @CurrentUser() user: RequestUser
  ): Promise<VerificationNotificationDto[]> {
    const rows = await this.notifications.findMine(user.sub);
    return rows.map((row) => this.toDto(row));
  }

  @Get('me/unread-count')
  async unreadCount(@CurrentUser() user: RequestUser): Promise<UnreadCountDto> {
    return { count: await this.notifications.unreadCount(user.sub) };
  }

  @Patch(':id/read')
  async markRead(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string
  ): Promise<VerificationNotificationDto> {
    return this.toDto(await this.notifications.markRead(user.sub, id));
  }

  @Post('read-all')
  async markAllRead(
    @CurrentUser() user: RequestUser
  ): Promise<{ updated: number }> {
    return this.notifications.markAllRead(user.sub);
  }

  private toDto(row: VerificationNotification): VerificationNotificationDto {
    return {
      id: row.id,
      requestId: row.requestId,
      correlationId: row.correlationId,
      type: row.type,
      title: row.title,
      body: row.body,
      readAt: row.readAt,
      createdAt: row.createdAt,
    };
  }
}
