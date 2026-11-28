import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { UploadController } from './upload.controller.js';

const mockService = {
  uploadFile: vi.fn(),
  findByAccountId: vi.fn(),
  getSignedAccess: vi.fn(),
  deleteUpload: vi.fn(),
};
const user = { sub: 'u1', email: 'a@b.com' } as never;

describe('UploadController', () => {
  let ctrl: UploadController;
  beforeEach(() => {
    vi.clearAllMocks();
    ctrl = new UploadController(mockService as never);
  });

  it('upload throws when no file', async () => {
    await expect(
      ctrl.upload(user, undefined as never, {} as never)
    ).rejects.toThrow(BadRequestException);
  });
  it('upload delegates', async () => {
    mockService.uploadFile.mockResolvedValue({ id: '1' });
    const r = await ctrl.upload(
      user,
      {
        originalname: 'a.png',
        mimetype: 'image/png',
        size: 1,
        buffer: Buffer.from('x'),
      } as never,
      { purpose: 'GENERAL' } as never
    );
    expect(r.id).toBe('1');
  });
  it('list delegates', async () => {
    mockService.findByAccountId.mockResolvedValue([]);
    await ctrl.list(user);
    expect(mockService.findByAccountId).toHaveBeenCalledWith('u1');
  });
  it('getSignedAccess delegates', async () => {
    mockService.getSignedAccess.mockResolvedValue({ url: 'u' });
    await ctrl.getSignedAccess(user, 'k', {} as never);
    expect(mockService.getSignedAccess).toHaveBeenCalledWith('u1', 'k');
  });
  it('delete delegates', async () => {
    mockService.deleteUpload.mockResolvedValue({ ok: true });
    await ctrl.delete(user, 'k');
    expect(mockService.deleteUpload).toHaveBeenCalledWith('u1', 'k');
  });
});
