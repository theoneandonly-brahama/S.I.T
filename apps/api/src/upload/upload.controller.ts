import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Inject,
  UseGuards,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UploadService } from './upload.service.js';
import { JwtAuthGuard } from '../auth/guards/auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { GetSignedAccessDto } from './dto/get-signed-access.dto.js';
import { UploadFileDto } from './dto/upload.dto.js';

interface RequestUser {
  sub: string;
  email: string;
  role?: string;
}

/**
 * Minimal shape of the multer-provided file on the request. Declared
 * locally because the global Express.Multer namespace augmentation is
 * not reliably resolved under isolatedModules.
 */
interface UploadedFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/**
 * UploadController exposes file upload endpoints.
 *
 *   POST   /upload                  — upload a file (multipart/form-data)
 *   GET    /upload/:key/signed-access — get a provider-issued GET URL
 *   DELETE /upload/:key             — delete a file
 *   GET    /upload                  — list all files for the current user
 *
 * All routes require a valid JWT access token. Ownership is enforced at the
 * service layer before a URL is issued. Bytes are fetched directly from the
 * object store through the short-lived URL, so the API never proxies files.
 */
@Controller('upload')
export class UploadController {
  constructor(
    @Inject(UploadService) private readonly uploadService: UploadService
  ) {}

  /**
   * Uploads a file for the authenticated account.
   * Accepts multipart/form-data with a `file` field and an optional
   * `purpose` field (GENERAL by default).
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB hard cap at the transport layer
      },
    })
  )
  async upload(
    @CurrentUser() user: RequestUser,
    @UploadedFile() file: UploadedFile,
    @Body() dto: UploadFileDto
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded.');
    }

    return this.uploadService.uploadFile(
      user.sub,
      {
        originalname: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        buffer: file.buffer,
      },
      dto.purpose
    );
  }

  /** Lists all uploads owned by the authenticated account. */
  @Get()
  @UseGuards(JwtAuthGuard)
  async list(@CurrentUser() user: RequestUser) {
    return this.uploadService.findByAccountId(user.sub);
  }

  /**
   * Returns provider-issued signed access metadata for a specific upload.
   * The storage key is the identifier; ownership is enforced first.
   */
  @Get(':key/signed-access')
  @UseGuards(JwtAuthGuard)
  async getSignedAccess(
    @CurrentUser() user: RequestUser,
    @Param('key') key: string,
    @Body() dto: GetSignedAccessDto
  ) {
    void dto; // reserved for future use (e.g. download format)
    return this.uploadService.getSignedAccess(user.sub, key);
  }

  /** Deletes an upload (object + database record). */
  @Delete(':key')
  @UseGuards(JwtAuthGuard)
  async delete(@CurrentUser() user: RequestUser, @Param('key') key: string) {
    return this.uploadService.deleteUpload(user.sub, key);
  }
}
