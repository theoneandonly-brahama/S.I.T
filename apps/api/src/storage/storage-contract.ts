/** Options applied to a short-lived object GET URL. */
export interface PresignedGetOptions {
  contentType: string;
  contentDisposition: string;
}

/** A provider-issued URL and its expiry, both computed together. */
export interface PresignedGet {
  url: string;
  expiresAt: Date;
}

/**
 * Boundary between upload logic and object storage. The checksum is stored as
 * object metadata so the migration can verify copied bytes without trusting
 * the source path.
 */
export interface ObjectStoragePort {
  put(
    key: string,
    body: Buffer,
    contentType: string,
    checksum: string
  ): Promise<void>;
  get(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  presignGet(
    key: string,
    options: PresignedGetOptions,
    expiresInSeconds: number
  ): Promise<PresignedGet>;
}

/** Injection token for the storage port. */
export const OBJECT_STORAGE = Symbol('OBJECT_STORAGE');
