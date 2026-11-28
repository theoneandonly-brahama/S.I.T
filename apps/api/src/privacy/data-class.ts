/**
 * Field-level data classification aligned with the four classes in the
 * approved requirements. Restricted values are refused by logs and generic
 * exports; confidential values are role-scoped and also kept out of logs.
 */
export type DataClass = 'PUBLIC' | 'INTERNAL' | 'CONFIDENTIAL' | 'RESTRICTED';

export const RESTRICTED_FIELDS: readonly string[] = [
  'passwordHash',
  'refreshTokenHash',
  'tokenHash',
  'accessToken',
  'refreshToken',
  'checksum',
  'matchedUploadId',
  'rejectionDetail',
  'detail',
  'body',
];

export const CONFIDENTIAL_FIELDS: readonly string[] = [
  'email',
  'accountId',
  'studentId',
  'originalName',
  'storageKey',
  'rejectionCategory',
  'decision',
];

export const PUBLIC_FIELDS: readonly string[] = [
  'programId',
  'institutionId',
  'publishedOfferId',
];

function classEntries(
  fields: readonly string[],
  dataClass: DataClass
): readonly (readonly [string, DataClass])[] {
  return fields.map((field): readonly [string, DataClass] => [
    field,
    dataClass,
  ]);
}

const CLASS_BY_FIELD: ReadonlyMap<string, DataClass> = new Map([
  ...classEntries(PUBLIC_FIELDS, 'PUBLIC'),
  ...classEntries(CONFIDENTIAL_FIELDS, 'CONFIDENTIAL'),
  ...classEntries(RESTRICTED_FIELDS, 'RESTRICTED'),
]);

/** Thrown when a restricted field reaches a boundary that refuses it. */
export class RestrictedFieldError extends Error {
  constructor(readonly field: string) {
    super(`Restricted field '${field}' cannot be logged or exported.`);
    this.name = 'RestrictedFieldError';
  }
}

export function dataClassOfField(field: string): DataClass {
  return CLASS_BY_FIELD.get(field) ?? 'INTERNAL';
}

export function isRestrictedField(field: string): boolean {
  return dataClassOfField(field) === 'RESTRICTED';
}

export function isLogForbiddenField(field: string): boolean {
  const dataClass = dataClassOfField(field);
  return dataClass === 'RESTRICTED' || dataClass === 'CONFIDENTIAL';
}
