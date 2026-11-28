import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role, type Favorite } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import {
  CreateFavoriteDto,
  FavoriteDeltaResponseDto,
  FavoriteListResponseDto,
  FavoriteResponseDto,
  ListFavoritesQueryDto,
  ResolveFavoritesDto,
  ResolveFavoritesResponseDto,
} from './dto/favorite.dto.js';
import { FavoriteService } from './favorite.service.js';

interface RequestUser {
  sub: string;
  email: string;
  role: Role;
}

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoriteController {
  constructor(private readonly favorites: FavoriteService) {}

  private toResponse(f: Favorite): FavoriteResponseDto {
    return {
      id: f.id,
      accountId: f.accountId,
      targetType: f.targetType,
      targetId: f.targetId,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
      deletedAt: f.deletedAt,
    };
  }

  @Post()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async add(@CurrentUser() user: RequestUser, @Body() dto: CreateFavoriteDto) {
    return this.toResponse(await this.favorites.add(user.sub, dto));
  }

  @Get()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async list(
    @CurrentUser() user: RequestUser,
    @Query() query: ListFavoritesQueryDto
  ): Promise<FavoriteListResponseDto> {
    const limit = query.limit ?? 20;
    const offset = query.offset ?? 0;
    const { data, total } = await this.favorites.list(user.sub, {
      limit,
      offset,
    });
    return { data: data.map((f) => this.toResponse(f)), total, limit, offset };
  }

  @Get('delta')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async delta(
    @CurrentUser() user: RequestUser,
    @Query('since') since?: string
  ): Promise<FavoriteDeltaResponseDto> {
    const result = await this.favorites.delta(user.sub, since);
    return {
      data: result.data.map((f) => this.toResponse(f)),
      nextSince: result.nextSince,
    };
  }

  @Post('resolve')
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  async resolve(
    @CurrentUser() user: RequestUser,
    @Body() dto: ResolveFavoritesDto
  ): Promise<ResolveFavoritesResponseDto> {
    return this.favorites.resolve(user.sub, dto.ids ?? []);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: RequestUser,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    return this.toResponse(await this.favorites.remove(user.sub, id));
  }
}
