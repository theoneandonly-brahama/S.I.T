import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes, createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { UploadPurpose, type Upload } from '@prisma/client';
import {
  UploadResponseDto,
  UploadSignedAccessDto,
  ALLOWED_MIME_TYPES,
} from './dto/upload.dto.js';
import {
  ORGANIZATION_LOGO_MAX_SIZE,
  ORGANIZATION_LOGO_MIME_TYPES,
  PROFILE_CV_MAX_SIZE,
  PROFILE_CV_MIME_TYPES,
  PROFILE_PHOTO_MAX_SIZE,
  PROFILE_PHOTO_MIME_TYPES,
  VERIFICATION_DIPLOMA_MAX_SIZE,
  VERIFICATION_DIPLOMA_MIME_TYPES,
  VERIFICATION_IDENTITY_MAX_SIZE,
  VERIFICATION_IDENTITY_MIME_TYPES,
  isSquareImage,
  matchesMimeMagic,
} from './upload.constants.js';
import { OBJECT_STORAGE } from '../storage/storage-contract.js';
import type { ObjectStoragePort } from '../storage/storage-contract.js';

const PRE_SIGNED_TTL_SECONDS = 15 * 60;

/**
 * Minimal upload metadata a consumer needs to confirm ownership. Storage keys
 * and original filenames are deliberately omitted: callers only need to know
 * which identifiers exist and who owns them.
 */
export interface OwnedUploadReference {
  id: string;
  accountId: string;
  mimeType: string;
  size: number;
  checksum: string | null;
  purpose: UploadPurpose;
  createdAt: Date;
}

/**
 * Metadata needed for same-slot duplicate comparison. Storage keys and
 * original filenames are omitted; the checksum is a content fingerprint, not
 * a bearer credential.
 */
export interface ChecksumUploadReference {
  id: string;
  accountId: string;
  // Prisma does not narrow nullable columns through a `not: null` filter;
  // consumers still skip null before comparison.
  checksum: string | null;
  purpose: UploadPurpose;
  createdAt: Date;
}

/**
 * UploadService handles private file uploads with size caps, content-type
 * verification, private storage keys and short-lived object URLs.
 *
 * Bytes go through the storage port; PostgreSQL keeps only metadata and
 * ownership. The original client filename is never used as an object key.
 */
@Injectable()
export class UploadService {
  private readonly maxSize: number;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStoragePort
  ) {
    this.maxSize = Number(process.env.UPLOAD_MAX_SIZE) || 5242880; // 5 MB
  }

  /**
   * Uploads a file for an account under the policy of the requested slot.
   * The object is written before the metadata row; a failed row write removes
   * the object so no orphan is left behind.
   */
  async uploadFile(
    accountId: string,
    file: {
      originalname: string;
      mimetype: string;
      size: number;
      buffer: Buffer;
    },
    purpose: UploadPurpose = 'GENERAL'
  ): Promise<UploadResponseDto> {
    const policy = this.policyFor(purpose);

    if (file.size > policy.maxSize) {
      throw new BadRequestException(
        `File too large. Maximum size is ${policy.maxSize} bytes (${Math.round(policy.maxSize / 1024 / 1024)} MB).`
      );
    }

    if (!policy.allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `File type '${file.mimetype}' is not allowed. Allowed types: ${policy.allowedMimeTypes.join(', ')}.`
      );
    }

    if (!matchesMimeMagic(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        `File content does not match the declared type '${file.mimetype}'.`
      );
    }

    if (
      purpose === 'ORGANIZATION_LOGO' &&
      !isSquareImage(file.buffer, file.mimetype)
    ) {
      throw new BadRequestException(
        'Organization logo must be a square image.'
      );
    }

    const extension = this.safeExtension(file.originalname, file.mimetype);
    const storageKey = `${randomBytes(16).toString('hex')}${extension}`;
    const checksum = createHash('sha256').update(file.buffer).digest('hex');

    await this.storage.put(storageKey, file.buffer, file.mimetype, checksum);

    let upload;
    try {
      upload = await this.prisma.upload.create({
        data: {
          accountId,
          originalName: file.originalname,
          storageKey,
          mimeType: file.mimetype,
          size: file.size,
          checksum,
          purpose,
        },
      });
    } catch (error) {
      await Promise.resolve(this.storage.delete(storageKey)).catch(
        () => undefined
      );
      throw error;
    }

    return this.toResponse(upload);
  }

  /**
   * Returns a provider-issued GET URL for a private upload. Ownership is
   * checked first; the URL is a bearer credential for its fifteen-minute
   * window and is never logged.
   */
  async getSignedAccess(
    accountId: string,
    storageKey: string
  ): Promise<UploadSignedAccessDto> {
    const upload = await this.prisma.upload.findUnique({
      where: { storageKey },
    });
    if (!upload) {
      throw new NotFoundException('Upload not found.');
    }

    if (upload.accountId !== accountId) {
      throw new UnauthorizedException('You do not have access to this upload.');
    }

    return this.signedAccess(upload);
  }

  /**
   * Privileged presigning for a verification reviewer. This method performs
   * no authorization by itself: VerificationReviewService must first prove
   * that the upload is evidence on an eligible request and that the reviewer
   * is not the request owner. Keeping the check in that service avoids a
   * second, weaker ownership rule here.
   */
  async getEvidenceAccess(uploadId: string): Promise<UploadSignedAccessDto> {
    const upload = await this.prisma.upload.findUnique({
      where: { id: uploadId },
    });
    if (!upload) {
      throw new NotFoundException('Upload not found.');
    }

    return this.signedAccess(upload);
  }

  private async signedAccess(upload: Upload): Promise<UploadSignedAccessDto> {
    const signed = await this.storage.presignGet(
      upload.storageKey,
      {
        contentType: upload.mimeType,
        contentDisposition: `attachment; filename="${this.safeDownloadName(upload.originalName)}"`,
      },
      PRE_SIGNED_TTL_SECONDS
    );

    return {
      id: upload.id,
      accountId: upload.accountId,
      originalName: upload.originalName,
      storageKey: upload.storageKey,
      mimeType: upload.mimeType,
      size: upload.size,
      purpose: upload.purpose,
      checksum: upload.checksum ?? null,
      downloadUrl: signed.url,
      expiresAt: signed.expiresAt,
    };
  }

  /** Deletes the object first, then the metadata row. */
  async deleteUpload(accountId: string, storageKey: string): Promise<void> {
    const upload = await this.prisma.upload.findUnique({
      where: { storageKey },
    });
    if (!upload) {
      throw new NotFoundException('Upload not found.');
    }
    if (upload.accountId !== accountId) {
      throw new UnauthorizedException('You do not have access to this upload.');
    }

    await this.storage.delete(upload.storageKey);
    await this.prisma.upload.delete({ where: { storageKey } });
  }

  /** Finds all uploads for an account (owned uploads only). */
  async findByAccountId(accountId: string) {
    return this.prisma.upload.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Returns the subset of identifiers that belong to `accountId`.
   *
   * Ownership is enforced in the query, not by fetching rows and filtering in
   * TypeScript. Only the fields needed for an ownership decision are selected;
   * storage keys are never handed to another module.
   */
  async findOwnedByIds(
    accountId: string,
    ids: readonly string[]
  ): Promise<OwnedUploadReference[]> {
    if (ids.length === 0) {
      return [];
    }

    return this.prisma.upload.findMany({
      where: { id: { in: [...new Set(ids)] }, accountId },
      select: {
        id: true,
        accountId: true,
        mimeType: true,
        size: true,
        checksum: true,
        purpose: true,
        createdAt: true,
      },
    });
  }

  /**
   * Returns same-purpose checksum metadata across all accounts. The current
   * upload is excluded so a file can never be flagged against itself. Rows
   * without a checksum are ignored because they cannot be compared.
   *
   * This is the only path duplicate detection has to upload metadata.
   */
  async findChecksumsByPurpose(
    purpose: UploadPurpose,
    excludeUploadId: string
  ): Promise<ChecksumUploadReference[]> {
    return this.prisma.upload.findMany({
      where: {
        purpose,
        id: { not: excludeUploadId },
        checksum: { not: null },
      },
      select: {
        id: true,
        accountId: true,
        checksum: true,
        purpose: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  private policyFor(purpose: UploadPurpose): {
    maxSize: number;
    allowedMimeTypes: readonly string[];
  } {
    switch (purpose) {
      case 'PROFILE_PHOTO':
        return {
          maxSize: PROFILE_PHOTO_MAX_SIZE,
          allowedMimeTypes: PROFILE_PHOTO_MIME_TYPES,
        };
      case 'PROFILE_CV':
        return {
          maxSize: PROFILE_CV_MAX_SIZE,
          allowedMimeTypes: PROFILE_CV_MIME_TYPES,
        };
      case 'VERIFICATION_IDENTITY':
        return {
          maxSize: VERIFICATION_IDENTITY_MAX_SIZE,
          allowedMimeTypes: VERIFICATION_IDENTITY_MIME_TYPES,
        };
      case 'VERIFICATION_DIPLOMA':
        return {
          maxSize: VERIFICATION_DIPLOMA_MAX_SIZE,
          allowedMimeTypes: VERIFICATION_DIPLOMA_MIME_TYPES,
        };
      case 'ORGANIZATION_LOGO':
        return {
          maxSize: ORGANIZATION_LOGO_MAX_SIZE,
          allowedMimeTypes: ORGANIZATION_LOGO_MIME_TYPES,
        };
      case 'GENERAL':
      default:
        return {
          maxSize: this.maxSize,
          allowedMimeTypes: ALLOWED_MIME_TYPES,
        };
    }
  }

  private safeExtension(originalName: string, mimeType: string): string {
    const extByMime: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/gif': '.gif',
      'image/webp': '.webp',
      'application/pdf': '.pdf',
    };
    return extByMime[mimeType] || '.bin';
  }

  /** Prevents header injection through a client-supplied filename. */
  private safeDownloadName(originalName: string): string {
    const base = originalName.split(/[\\/]/).pop() ?? 'download';
    const cleaned = base.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^\.+/, '');
    return cleaned.slice(0, 120) || 'download';
  }

  private toResponse(upload: {
    id: string;
    accountId: string;
    originalName: string;
    storageKey: string;
    mimeType: string;
    size: number;
    checksum: string | null;
    purpose: UploadPurpose;
    createdAt: Date;
  }): UploadResponseDto {
    return {
      id: upload.id,
      accountId: upload.accountId,
      originalName: upload.originalName,
      storageKey: upload.storageKey,
      mimeType: upload.mimeType,
      size: upload.size,
      checksum: upload.checksum ?? null,
      purpose: upload.purpose,
      createdAt: upload.createdAt,
    };
  }
}
