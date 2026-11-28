import { normalizeLocale } from './index';

type AnyRecord = Record<string, unknown>;

export function pickTranslation(
  translations: readonly object[] | undefined | null,
  preferred: string | undefined,
  fallback: string | undefined
): AnyRecord | undefined {
  if (!translations?.length) return undefined;
  const arr = translations as readonly AnyRecord[];
  const pLoc = normalizeLocale(preferred);
  const fLoc = normalizeLocale(fallback);
  return (
    arr.find((t) => normalizeLocale(String(t.locale ?? '')) === pLoc) ??
    arr.find((t) => normalizeLocale(String(t.locale ?? '')) === fLoc) ??
    arr[0]
  );
}

export function entityText(
  entity: object,
  translations: readonly object[] | undefined | null,
  field: string,
  locale: string | undefined
): string {
  const e = entity as AnyRecord;
  const t = pickTranslation(
    translations,
    locale,
    String(e.defaultLocale || 'fr')
  );
  const v = t?.[field] ?? e[field];
  return typeof v === 'string' ? v : v == null ? '' : String(v);
}

export function formatDate(
  value: string | Date | null | undefined,
  locale: string
) {
  if (!value) return '';
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(normalizeLocale(locale), {
    dateStyle: 'medium',
  }).format(d);
}

export function formatMoney(
  amount: string | number | null | undefined,
  currency: string | null | undefined,
  locale: string
) {
  if (amount == null || amount === '') return '';
  const n = typeof amount === 'number' ? amount : Number(amount);
  if (Number.isNaN(n)) return String(amount);
  try {
    return new Intl.NumberFormat(normalizeLocale(locale), {
      style: currency ? 'currency' : 'decimal',
      currency: currency || undefined,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${amount}${currency ? ` ${currency}` : ''}`;
  }
}
