import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  getSignedUrl: vi.fn(),
  clients: [] as Array<{ config?: { endpoint?: string } }>,
}));

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = mocks.send;
    config?: { endpoint?: string };
    constructor(config?: { endpoint?: string }) {
      this.config = config;
      mocks.clients.push(this);
    }
  },
  PutObjectCommand: class {
    name = 'put';
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
  GetObjectCommand: class {
    name = 'get';
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
  DeleteObjectCommand: class {
    name = 'delete';
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: mocks.getSignedUrl,
}));

import { S3ObjectStorage } from './s3-object-storage.js';

describe('S3ObjectStorage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    delete process.env.S3_PUBLIC_ENDPOINT;
    mocks.clients.length = 0;
    vi.stubEnv('S3_BUCKET', 'sit-uploads');
  });

  it('writes the object with its checksum in metadata', async () => {
    const storage = new S3ObjectStorage();

    await storage.put('key.pdf', Buffer.from('%PDF'), 'application/pdf', 'abc');

    expect(mocks.send).toHaveBeenCalledWith({
      name: 'put',
      input: {
        Bucket: 'sit-uploads',
        Key: 'key.pdf',
        Body: Buffer.from('%PDF'),
        ContentType: 'application/pdf',
        Metadata: { checksum: 'abc' },
      },
    });
  });

  it('returns object bytes through the byte-array helper', async () => {
    mocks.send.mockResolvedValue({
      Body: {
        transformToByteArray: vi.fn().mockResolvedValue(Buffer.from('bytes')),
      },
    });
    const storage = new S3ObjectStorage();

    await expect(storage.get('key.pdf')).resolves.toEqual(Buffer.from('bytes'));
  });

  it('presigns a GET with response headers and a fifteen-minute window', async () => {
    mocks.getSignedUrl.mockResolvedValue('https://objects.example.com/signed');
    const storage = new S3ObjectStorage();

    const result = await storage.presignGet(
      'key.pdf',
      {
        contentType: 'application/pdf',
        contentDisposition: 'attachment; filename="cv.pdf"',
      },
      900
    );

    expect(mocks.getSignedUrl).toHaveBeenCalledWith(
      expect.anything(),
      {
        name: 'get',
        input: {
          Bucket: 'sit-uploads',
          Key: 'key.pdf',
          ResponseContentType: 'application/pdf',
          ResponseContentDisposition: 'attachment; filename="cv.pdf"',
        },
      },
      { expiresIn: 900 }
    );
    expect(result.url).toBe('https://objects.example.com/signed');
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('presigns with the browser-reachable public endpoint', async () => {
    vi.stubEnv('S3_ENDPOINT', 'http://minio:9000');
    vi.stubEnv('S3_PUBLIC_ENDPOINT', 'http://127.0.0.1:9000');
    mocks.getSignedUrl.mockResolvedValue('http://127.0.0.1:9000/signed');

    const storage = new S3ObjectStorage();
    await storage.presignGet(
      'key.jpg',
      {
        contentType: 'image/jpeg',
        contentDisposition: 'attachment; filename="photo.jpg"',
      },
      900
    );

    expect(mocks.clients).toHaveLength(2);
    expect(mocks.clients[0].config?.endpoint).toBe('http://minio:9000');
    expect(mocks.clients[1].config?.endpoint).toBe('http://127.0.0.1:9000');
    expect(mocks.getSignedUrl).toHaveBeenCalledWith(
      mocks.clients[1],
      expect.anything(),
      { expiresIn: 900 }
    );
  });

  it('deletes only the requested key', async () => {
    const storage = new S3ObjectStorage();

    await storage.delete('key.pdf');

    expect(mocks.send).toHaveBeenCalledWith({
      name: 'delete',
      input: { Bucket: 'sit-uploads', Key: 'key.pdf' },
    });
  });
});
