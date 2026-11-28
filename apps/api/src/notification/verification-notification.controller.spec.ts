import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VerificationNotificationController } from './verification-notification.controller.js';
import { VerificationNotificationService } from './verification-notification.service.js';

const now = new Date();
const row = {
  id: 'notification-id',
  requestId: 'request-id',
  correlationId: 'stable-correlation-id',
  type: 'REJECTED' as const,
  title: 'Verification update',
  body: 'Document quality: Identity document is blurred.',
  readAt: null,
  createdAt: now,
};

const mockService = {
  findMine: vi.fn(),
} as unknown as VerificationNotificationService;

const controller = new VerificationNotificationController(mockService);

beforeEach(() => {
  vi.resetAllMocks();
  mockService.findMine.mockResolvedValue([row]);
});

describe('VerificationNotificationController', () => {
  it('reads only the authenticated account notifications', async () => {
    const result = await controller.mine({ sub: 'student-id' });

    expect(mockService.findMine).toHaveBeenCalledWith('student-id');
    expect(result).toEqual([row]);
  });
});
