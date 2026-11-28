import { Injectable } from '@nestjs/common';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  ObjectStoragePort,
  PresignedGet,
  PresignedGetOptions,
} from './storage-contract.js';

/**
 * S3-compatible adapter. The local Compose stack supplies SILO through the
 * same API, so no provider-specific code appears outside this class.
 *
 * Server-side operations use S3_ENDPOINT (the container network hostname).
 * Presigned URLs are consumed by the browser, so they use S3_PUBLIC_ENDPOINT
 * when one is configured. Without that override the public endpoint equals
 * S3_ENDPOINT, which is correct for local non-Compose development.
 *
 * Credentials are never logged or exposed through a response.
 */
@Injectable()
export class S3ObjectStorage implements ObjectStoragePort {
  private readonly client: S3Client;
  private readonly presignClient: S3Client;
  private readonly bucket: string;

  constructor() {
    this.bucket = process.env.S3_BUCKET || 'sit-uploads';
    const endpoint = process.env.S3_ENDPOINT || 'http://127.0.0.1:9000';
    const publicEndpoint = process.env.S3_PUBLIC_ENDPOINT || endpoint;

    this.client = createClient(endpoint);
    this.presignClient =
      publicEndpoint === endpoint ? this.client : createClient(publicEndpoint);
  }

  async put(
    key: string,
    body: Buffer,
    contentType: string,
    checksum: string
  ): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        Metadata: { checksum },
      })
    );
  }

  async get(key: string): Promise<Buffer> {
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key })
    );
    if (!result.Body) {
      throw new Error('Object has no body.');
    }
    return Buffer.from(await result.Body.transformToByteArray());
  }

  async delete(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key })
    );
  }

  async presignGet(
    key: string,
    options: PresignedGetOptions,
    expiresInSeconds: number
  ): Promise<PresignedGet> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentType: options.contentType,
      ResponseContentDisposition: options.contentDisposition,
    });
    const url = await getSignedUrl(this.presignClient, command, {
      expiresIn: expiresInSeconds,
    });
    return { url, expiresAt: new Date(Date.now() + expiresInSeconds * 1000) };
  }
}

function createClient(endpoint: string): S3Client {
  return new S3Client({
    endpoint,
    region: process.env.S3_REGION || 'us-east-1',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY || 'sit_local_access',
      secretAccessKey: process.env.S3_SECRET_KEY || 'sit_local_secret_only',
    },
  });
}
