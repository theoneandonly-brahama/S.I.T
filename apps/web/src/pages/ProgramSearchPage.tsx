import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  searchPublicPrograms,
  getProgramRecommendations,
  ApiError,
} from '../api/client.ts';
import type {
  PublicProgramResponse,
  ProgramRecommendationResponse,
} from '@sit/contract';
import Alert from '../components/ui/Alert.tsx';
import FavoriteButton from '../components/FavoriteButton.tsx';
import { loadSession } from '../auth/session.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { entityText, formatDate, formatMoney } from '../i18n/localize.ts';

const KEYS = [
  'q',
  'field',
  'level',
  'degree',
  'language',
  'city',
  'minFee',
  'maxFee',
  'deadlineBefore',
  'deadlineAfter',
] as const;
export default function ProgramSearchPage() {
  const { t, i18n } = useTranslation();
  const [sp, setSp] = useSearchParams();
  const [items, setItems] = useState<PublicProgramResponse[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recs, setRecs] = useState<ProgramRecommendationResponse[]>([]);
  const session = loadSession();
  const fav = useFavorites(session);
  const get = (k: string) => sp.get(k) || '';
  const [form, setForm] = useState<Record<(typeof KEYS)[number], string>>(
    () =>
      Object.fromEntries(KEYS.map((k) => [k, get(k)])) as Record<
        (typeof KEYS)[number],
        string
      >
  );
  const [filtersOpen, setFiltersOpen] = useState(() =>
    KEYS.some((k) => !!get(k))
  );

  useEffect(() => {
    setForm(
      Object.fromEntries(KEYS.map((k) => [k, get(k)])) as Record<
        (typeof KEYS)[number],
        string
      >
    );
  }, [sp.toString()]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const params: Record<string, string | number> = { limit: 12 };
    for (const k of KEYS) {
      const v = get(k);
      if (v) params[k] = k === 'minFee' || k === 'maxFee' ? Number(v) : v;
    }
    searchPublicPrograms(params)
      .then((res) => {
        if (!active) return;
        setItems(res.data);
        setNextCursor(res.nextCursor);
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof ApiError ? e.messages.join(' ') : t('common.error')
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sp.toString(), t]);

  useEffect(() => {
    if (!session || session.account.role !== 'STUDENT') return;
    let active = true;
    getProgramRecommendations(session.tokens.accessToken, 8)
      .then((r) => {
        if (active) setRecs(r.data || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken, session?.account.role]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    for (const k of KEYS) {
      const v = form[k].trim();
      if (v) next.set(k, v);
    }
    setSp(next);
    setFiltersOpen(false);
  }
  const activeFilters = KEYS.map((k) => [k, get(k)] as const).filter(
    ([, v]) => !!v
  );
  async function loadMore() {
    if (!nextCursor) return;
    const params: Record<string, string | number> = {
      limit: 12,
      cursor: nextCursor,
    };
    for (const k of KEYS) {
      const v = get(k);
      if (v) params[k] = k === 'minFee' || k === 'maxFee' ? Number(v) : v;
    }
    const res = await searchPublicPrograms(params);
    setItems((p) => [...p, ...res.data]);
    setNextCursor(res.nextCursor);
  }
  function set(k: (typeof KEYS)[number], v: string) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        {t('nav.programs')}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {t('search.title')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('search.subtitle')}
      </p>

      {session?.account.role === 'STUDENT' && recs.length > 0 && (
        <div className="mt-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                {t('search.recommendedForYou')}
              </p>
              <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
                {t('search.recommendedSubtitle')}
              </p>
            </div>
          </div>
          <div
            className="mt-4 flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory"
            tabIndex={0}
            role="region"
            aria-label={t('search.recommendedTitle')}
          >
            {recs.map((r) => {
              const p = r.program;
              const title = entityText(
                p,
                p.translations,
                'title',
                i18n.resolvedLanguage
              );
              return (
                <article
                  key={p.id}
                  className="card min-w-[280px] max-w-[320px] snap-start p-4 flex-shrink-0"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-300">
                    {p.organizationSlug}
                  </p>
                  <h2 className="mt-1 font-display text-base font-semibold line-clamp-2">
                    {title}
                  </h2>
                  <p className="mt-1 text-xs text-ink-500 dark:text-ink-300">
                    {p.level} · {p.degree}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.reasons.slice(0, 2).map((reason, i) => (
                      <span
                        key={i}
                        className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
                      >
                        {reason.reason}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[11px] text-ink-500">
                      {formatDate(
                        p.applicationDeadline,
                        i18n.resolvedLanguage || 'fr'
                      )}
                    </span>
                    <Link
                      to={`/organizations/${p.organizationSlug}/programs/${p.slug}`}
                      className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300"
                    >
                      {t('catalog.viewDetails')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-8 card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink-900 dark:text-white">
              {t('search.filters')}
            </p>
            {!filtersOpen && (
              <p className="text-xs text-ink-500 dark:text-ink-300">
                {activeFilters.length
                  ? t('search.appliedFilters')
                  : t('search.noFilters')}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            {filtersOpen
              ? t('search.hideFilters')
              : activeFilters.length
                ? t('search.editFilters')
                : t('search.showFilters')}
          </button>
        </div>
        {!filtersOpen && activeFilters.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {activeFilters.map(([k, v]) => {
              const labels: Record<string, string> = {
                q: t('search.query'),
                field: t('search.field'),
                level: t('search.level'),
                degree: t('search.degree'),
                language: t('search.teachingLanguage'),
                city: t('search.city'),
                minFee: t('search.minFee'),
                maxFee: t('search.maxFee'),
                deadlineBefore: t('search.deadlineBefore'),
                deadlineAfter: t('search.deadlineAfter'),
              };
              return (
                <span
                  key={k}
                  className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
                >
                  <span className="opacity-70">{labels[k] || k}:</span>
                  {v}
                </span>
              );
            })}
          </div>
        )}
        {filtersOpen && (
          <form
            onSubmit={submit}
            className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              className="form-input"
              placeholder={t('search.query')}
              value={form.q}
              onChange={(e) => set('q', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.field')}
              value={form.field}
              onChange={(e) => set('field', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.level')}
              value={form.level}
              onChange={(e) => set('level', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.degree')}
              value={form.degree}
              onChange={(e) => set('degree', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.teachingLanguage')}
              value={form.language}
              onChange={(e) => set('language', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.city')}
              value={form.city}
              onChange={(e) => set('city', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.minFee')}
              value={form.minFee}
              onChange={(e) => set('minFee', e.target.value)}
            />
            <input
              className="form-input"
              placeholder={t('search.maxFee')}
              value={form.maxFee}
              onChange={(e) => set('maxFee', e.target.value)}
            />
            <input
              className="form-input"
              type="date"
              aria-label={t('search.deadlineAfter')}
              value={form.deadlineAfter}
              onChange={(e) => set('deadlineAfter', e.target.value)}
            />
            <input
              className="form-input"
              type="date"
              aria-label={t('search.deadlineBefore')}
              value={form.deadlineBefore}
              onChange={(e) => set('deadlineBefore', e.target.value)}
            />
            <div className="sm:col-span-2 lg:col-span-4 flex gap-2">
              <button type="submit" className="btn btn-primary btn-md">
                {t('common.search')}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-md"
                onClick={() => {
                  setForm(
                    Object.fromEntries(KEYS.map((k) => [k, ''])) as Record<
                      (typeof KEYS)[number],
                      string
                    >
                  );
                  setSp(new URLSearchParams());
                  setFiltersOpen(true);
                }}
              >
                {t('common.clearFilters')}
              </button>
            </div>
          </form>
        )}
      </div>
      {error && (
        <div className="mt-6">
          <Alert messages={[error]} />
        </div>
      )}
      {loading ? (
        <p className="mt-8 text-sm text-ink-500">{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <p className="mt-8 card p-6 text-sm text-ink-500">
          {t('search.noResults')}
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {items.map((p) => {
              const title = entityText(
                p,
                p.translations,
                'title',
                i18n.resolvedLanguage
              );
              return (
                <article key={p.id} className="card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                        {p.organizationSlug}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold">
                        {title}
                      </h2>
                    </div>
                    {session && (
                      <FavoriteButton
                        active={fav.isFavorite('PROGRAM', p.id)}
                        onClick={() => void fav.toggle('PROGRAM', p.id)}
                      />
                    )}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-ink-500 dark:text-ink-300">
                    <div>
                      <dt className="font-medium">{t('catalog.level')}</dt>
                      <dd>{p.level || '-'}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">{t('catalog.degree')}</dt>
                      <dd>{p.degree || '-'}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">{t('catalog.language')}</dt>
                      <dd>{p.teachingLanguage || '-'}</dd>
                    </div>
                    <div>
                      <dt className="font-medium">{t('catalog.tuition')}</dt>
                      <dd>
                        {formatMoney(
                          p.tuitionFeeAmount,
                          p.tuitionFeeCurrency,
                          i18n.resolvedLanguage || 'fr'
                        )}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs text-ink-500">
                      {t('catalog.deadline')}:{' '}
                      {formatDate(
                        p.applicationDeadline,
                        i18n.resolvedLanguage || 'fr'
                      )}
                    </span>
                    <Link
                      to={`/organizations/${p.organizationSlug}/programs/${p.slug}`}
                      className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300"
                    >
                      {t('catalog.viewDetails')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {nextCursor && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => void loadMore()}
                className="btn btn-secondary btn-md"
              >
                {t('common.loadMore')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
