import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(
  new URL(
    '../../prisma/migrations/20261125160000_audit_privacy/migration.sql',
    import.meta.url
  ),
  'utf8'
);

describe('audit migration', () => {
  it('makes audit events append-only for updates, deletes and truncation', () => {
    expect(migration).toContain(
      'BEFORE UPDATE OR DELETE ON "VerificationAuditEvent"'
    );
    expect(migration).toContain('BEFORE TRUNCATE ON "VerificationAuditEvent"');
    expect(migration).toContain('audit_append_only_guard');
  });

  it('does not attach audit events to a cascading foreign key', () => {
    expect(migration).not.toContain('VerificationAuditEvent_requestId_fkey');
    expect(migration).not.toContain('VerificationAuditEvent_actorRef_fkey');
  });
});
