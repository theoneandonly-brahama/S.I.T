import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type {
  PublicAlternanceOfferResponse,
  PublicScholarshipResponse,
} from '@sit/contract';
import {
  ApiError,
  listPublicAlternanceOffers,
  listPublicScholarships,
} from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import FavoriteButton from '../components/FavoriteButton.tsx';
import { loadSession } from '../auth/session.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { entityText, formatDate } from '../i18n/localize.ts';

type Tab = 'scholarships' | 'offers';
const LIMIT = 12;

export default function OpportunitiesPage() {
  const { t, i18n } = useTranslation();
  const [sp, setSp] = useSearchParams();
  const tab: Tab = sp.get('tab') === 'offers' ? 'offers' : 'scholarships';
  const session = loadSession();
  const fav = useFavorites(session);

  const [scholarships, setScholarships] = useState<PublicScholarshipResponse[]>(
    []
  );
  const [offers, setOffers] = useState<PublicAlternanceOfferResponse[]>([]);
  const [sTotal, setSTotal] = useState(0);
  const [oTotal, setOTotal] = useState(0);
  const [sOffset, setSOffset] = useState(0);
  const [oOffset, setOOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const load =
      tab === 'scholarships'
        ? listPublicScholarships({ limit: LIMIT, offset: 0 }).then((r) => {
            if (!active) return;
            setScholarships(r.data);
            setSTotal(r.total);
            setSOffset(r.data.length);
          })
        : listPublicAlternanceOffers({ limit: LIMIT, offset: 0 }).then((r) => {
            if (!active) return;
            setOffers(r.data);
            setOTotal(r.total);
            setOOffset(r.data.length);
          });
    load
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
  }, [tab, t]);

  async function loadMore() {
    try {
      if (tab === 'scholarships') {
        const r = await listPublicScholarships({
          limit: LIMIT,
          offset: sOffset,
        });
        setScholarships((p) => [...p, ...r.data]);
        setSOffset((p) => p + r.data.length);
        setSTotal(r.total);
      } else {
        const r = await listPublicAlternanceOffers({
          limit: LIMIT,
          offset: oOffset,
        });
        setOffers((p) => [...p, ...r.data]);
        setOOffset((p) => p + r.data.length);
        setOTotal(r.total);
      }
    } catch (e) {
      setError(
        e instanceof ApiError ? e.messages.join(' ') : t('common.error')
      );
    }
  }

  const itemsCount =
    tab === 'scholarships' ? scholarships.length : offers.length;
  const total = tab === 'scholarships' ? sTotal : oTotal;
  const canLoadMore = itemsCount < total;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          {t('nav.opportunities')}
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white sm:text-4xl">
          {t('opportunities.title')}
        </h1>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
          {t('opportunities.subtitle')}
        </p>
      </div>

      <div className="mt-8 inline-flex rounded-2xl border border-ink-200/70 bg-white p-1 dark:border-white/10 dark:bg-white/5">
        {(['scholarships', 'offers'] as Tab[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSp({ tab: k })}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${tab === k ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-600 hover:text-ink-900 dark:text-ink-300 dark:hover:text-white'}`}
          >
            {k === 'scholarships'
              ? t('opportunities.scholarships')
              : t('opportunities.offers')}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-6">
          <Alert messages={[error]} />
        </div>
      )}
      {loading ? (
        <p className="mt-8 text-sm text-ink-500">{t('common.loading')}</p>
      ) : (
        <>
          {tab === 'scholarships' ? (
            scholarships.length === 0 ? (
              <p className="mt-8 card p-6 text-sm text-ink-500">
                {t('opportunities.noScholarships')}
              </p>
            ) : (
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {scholarships.map((s) => {
                  const title = entityText(
                    s,
                    s.translations,
                    'title',
                    i18n.resolvedLanguage
                  );
                  const desc = entityText(
                    s,
                    s.translations,
                    'description',
                    i18n.resolvedLanguage
                  );
                  return (
                    <article
                      key={s.id}
                      className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                            {s.organizationSlug || t('common.external')}
                          </p>
                          <h2 className="mt-1 font-display text-lg font-semibold text-ink-900 dark:text-white">
                            {title}
                          </h2>
                        </div>
                        {session && (
                          <FavoriteButton
                            active={fav.isFavorite('SCHOLARSHIP', s.id)}
                            onClick={() => void fav.toggle('SCHOLARSHIP', s.id)}
                          />
                        )}
                      </div>
                      <p className="mt-2 line-clamp-3 text-sm text-ink-500 dark:text-ink-300">
                        {desc || '—'}
                      </p>
                      <div className="mt-4 flex items-center justify-between text-xs text-ink-500 dark:text-ink-300">
                        <span>
                          {formatDate(
                            s.closingDate,
                            i18n.resolvedLanguage || 'fr'
                          )}
                        </span>
                        <Link
                          to={`/scholarships/${s.slug}`}
                          className="font-medium text-brand-600 hover:underline dark:text-brand-300"
                        >
                          {t('catalog.viewDetails')}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : offers.length === 0 ? (
            <p className="mt-8 card p-6 text-sm text-ink-500">
              {t('opportunities.noOffers')}
            </p>
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {offers.map((o) => {
                const title = entityText(
                  o,
                  o.translations,
                  'title',
                  i18n.resolvedLanguage
                );
                const desc = entityText(
                  o,
                  o.translations,
                  'description',
                  i18n.resolvedLanguage
                );
                return (
                  <article
                    key={o.id}
                    className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                          {o.organizationSlug}
                        </p>
                        <h2 className="mt-1 font-display text-lg font-semibold text-ink-900 dark:text-white">
                          {title}
                        </h2>
                      </div>
                      {session && (
                        <FavoriteButton
                          active={fav.isFavorite('ALTERNANCE_OFFER', o.id)}
                          onClick={() =>
                            void fav.toggle('ALTERNANCE_OFFER', o.id)
                          }
                        />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-500 dark:text-ink-300">
                      {o.contractType} · {o.location || '—'}
                    </p>
                    <p className="mt-2 line-clamp-3 text-sm text-ink-500 dark:text-ink-300">
                      {desc || '—'}
                    </p>
                    <div className="mt-4 flex items-center justify-between text-xs text-ink-500 dark:text-ink-300">
                      <span>
                        {formatDate(o.startDate, i18n.resolvedLanguage || 'fr')}
                      </span>
                      <Link
                        to={`/organizations/${o.organizationSlug}/offers/${o.slug}`}
                        className="font-medium text-brand-600 hover:underline dark:text-brand-300"
                      >
                        {t('catalog.viewDetails')}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {canLoadMore && (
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
