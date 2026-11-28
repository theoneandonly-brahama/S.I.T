import { useTranslation } from 'react-i18next';

type Locale = 'fr' | 'en' | 'ar';
export type ScholarshipTranslationForm = {
  locale: Locale;
  title: string;
  description: string;
  eligibilityCriteria: string;
  amount: string;
  coverage: string;
};
const LOCALES: Locale[] = ['fr', 'en', 'ar'];
const empty = (locale: Locale): ScholarshipTranslationForm => ({
  locale,
  title: '',
  description: '',
  eligibilityCriteria: '',
  amount: '',
  coverage: '',
});

export function ScholarshipTranslationsEditor({
  value,
  onChange,
  defaultLocale,
}: {
  value: ScholarshipTranslationForm[];
  onChange: (v: ScholarshipTranslationForm[]) => void;
  defaultLocale: Locale;
}) {
  const { t } = useTranslation();
  function upsert(locale: Locale) {
    if (value.some((v) => v.locale === locale)) return;
    onChange([...value, empty(locale)]);
  }
  function remove(locale: Locale) {
    if (value.length <= 1) return;
    onChange(value.filter((v) => v.locale !== locale));
  }
  function patch(locale: Locale, p: Partial<ScholarshipTranslationForm>) {
    onChange(value.map((v) => (v.locale === locale ? { ...v, ...p } : v)));
  }
  return (
    <div className="sm:col-span-2 space-y-3 rounded-xl border border-ink-200 p-4 dark:border-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{t('manage.translations')}</p>
        <div className="flex gap-2">
          {LOCALES.filter((l) => !value.some((v) => v.locale === l)).map(
            (l) => (
              <button
                key={l}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => upsert(l)}
              >
                + {l.toUpperCase()}
              </button>
            )
          )}
        </div>
      </div>
      {value.map((tr) => (
        <div
          key={tr.locale}
          className="rounded-xl bg-ink-50 p-3 dark:bg-white/5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.18em]">
              {tr.locale}{' '}
              {tr.locale === defaultLocale
                ? `(${t('manage.defaultLocale')})`
                : ''}
            </span>
            {value.length > 1 && (
              <button
                type="button"
                className="text-xs text-ink-500 hover:underline"
                onClick={() => remove(tr.locale)}
              >
                {t('favorites.remove')}
              </button>
            )}
          </div>
          <input
            className="form-input"
            placeholder={`${t('manage.title')} (${tr.locale})`}
            value={tr.title}
            onChange={(e) => patch(tr.locale, { title: e.target.value })}
          />
          <textarea
            className="form-input"
            placeholder={`${t('manage.description')} (${tr.locale})`}
            value={tr.description}
            onChange={(e) => patch(tr.locale, { description: e.target.value })}
          />
          <textarea
            className="form-input"
            placeholder={`${t('manage.eligibility')} (${tr.locale})`}
            value={tr.eligibilityCriteria}
            onChange={(e) =>
              patch(tr.locale, { eligibilityCriteria: e.target.value })
            }
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="form-input"
              placeholder={`${t('manage.amount')} (${tr.locale})`}
              value={tr.amount}
              onChange={(e) => patch(tr.locale, { amount: e.target.value })}
            />
            <input
              className="form-input"
              placeholder={`${t('manage.coverage')} (${tr.locale})`}
              value={tr.coverage}
              onChange={(e) => patch(tr.locale, { coverage: e.target.value })}
            />
          </div>
        </div>
      ))}
      <div className="rounded-xl border border-dashed border-ink-200 p-3 text-sm dark:border-white/10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-500">
          {t('manage.previewTitle')} ({defaultLocale})
        </p>
        {(() => {
          const tr = value.find((v) => v.locale === defaultLocale) ?? value[0];
          return tr ? (
            <div className="mt-2 space-y-1">
              <p className="font-medium">{tr.title || '-'}</p>
              <p className="text-ink-500">{tr.description || '-'}</p>
              <p className="text-xs text-ink-500">
                {tr.eligibilityCriteria || '-'}
              </p>
            </div>
          ) : null;
        })()}
      </div>
    </div>
  );
}
export function toScholarshipTranslations(value: ScholarshipTranslationForm[]) {
  return value
    .filter(
      (v) =>
        v.title.trim() || v.description.trim() || v.eligibilityCriteria.trim()
    )
    .map((v) => ({
      locale: v.locale,
      title: v.title,
      description: v.description,
      eligibilityCriteria: v.eligibilityCriteria,
      amount: v.amount || null,
      coverage: v.coverage || null,
    }));
}
export function fromScholarshipTranslations(
  trs:
    | Array<{
        locale: string;
        title: string;
        description: string;
        eligibilityCriteria: string;
        amount?: string | null;
        coverage?: string | null;
      }>
    | undefined
    | null,
  fallback: {
    locale: Locale;
    title: string;
    description: string;
    eligibilityCriteria: string;
    amount?: string;
    coverage?: string;
  }
): ScholarshipTranslationForm[] {
  if (!trs?.length)
    return [
      {
        locale: fallback.locale,
        title: fallback.title,
        description: fallback.description,
        eligibilityCriteria: fallback.eligibilityCriteria,
        amount: fallback.amount || '',
        coverage: fallback.coverage || '',
      },
    ];
  return trs.map((t) => ({
    locale: (['fr', 'en', 'ar'].includes(t.locale) ? t.locale : 'fr') as Locale,
    title: t.title || '',
    description: t.description || '',
    eligibilityCriteria: t.eligibilityCriteria || '',
    amount: t.amount || '',
    coverage: t.coverage || '',
  }));
}
