import { describe, expect, it } from 'vitest';
import { buildVerificationMessage } from './verification-message.builder.js';

describe('buildVerificationMessage', () => {
  it('builds approval content without a reason', () => {
    const content = buildVerificationMessage({
      to: 'student@example.test',
      decision: 'approved',
      correlationId: 'correlation-id',
    });

    expect(content.type).toBe('APPROVED');
    expect(content.title).toBe('Verification approved');
    expect(content.body).toContain('correlation-id');
    expect(content.body).not.toContain('rejected');
    expect(content.mail.to).toBe('student@example.test');
    expect(content.mail.text).toContain(content.body);
  });

  it('builds rejection content from the category label and free text', () => {
    const content = buildVerificationMessage({
      to: 'student@example.test',
      decision: 'rejected',
      correlationId: 'correlation-id',
      reason: {
        category: 'DOCUMENT_QUALITY',
        detail: 'Identity document is blurred.',
      },
    });

    expect(content.type).toBe('REJECTED');
    expect(content.title).toBe('Verification update');
    expect(content.body).toContain('Document quality');
    expect(content.body).toContain('Identity document is blurred.');
    expect(content.mail.subject).toBe('S.I.T verification update');
  });
});
