import {
  RestrictedFieldError,
  dataClassOfField,
  isRestrictedField,
} from './data-class.js';

/**
 * Emits only explicitly allowlisted fields. A restricted field is refused
 * even if present in the source row, so adding it to the contract is a
 * visible decision rather than an accidental leak.
 */
export function exportAllowlisted<T extends object>(
  value: T,
  fields: readonly string[]
): Record<string, unknown> {
  for (const field of fields) {
    if (dataClassOfField(field) === 'RESTRICTED') {
      throw new RestrictedFieldError(field);
    }
  }

  const source = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      result[field] = source[field];
    }
  }

  assertNoRestrictedFields(result);
  return result;
}

/** Recursive guard for nested export payloads. */
export function assertNoRestrictedFields(value: unknown): void {
  if (value === null || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    value.forEach(assertNoRestrictedFields);
    return;
  }

  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isRestrictedField(key)) {
      throw new RestrictedFieldError(key);
    }
    assertNoRestrictedFields(entry);
  }
}
