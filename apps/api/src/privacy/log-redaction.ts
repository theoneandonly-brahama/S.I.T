import { isLogForbiddenField } from './data-class.js';

export const REDACTED_VALUE = '[REDACTED]';

/**
 * Produces a log-safe copy. Restricted keys remain visible by name so a
 * reviewer can see what was withheld, but their values never enter the stream.
 */
export function redactForLog(value: unknown): unknown {
  return redact(value, new WeakSet<object>());
}

function redact(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (seen.has(value)) {
    return '[CIRCULAR]';
  }
  seen.add(value);

  if (value instanceof Error) {
    const extra = redact({ ...value }, seen) as Record<string, unknown>;
    return {
      name: value.name,
      message: value.message,
      ...extra,
    };
  }

  if (Array.isArray(value)) {
    return value.map((entry) => redact(entry, seen));
  }

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    result[key] = isLogForbiddenField(key)
      ? REDACTED_VALUE
      : redact(entry, seen);
  }
  return result;
}
