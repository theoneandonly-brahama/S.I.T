import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { listPublicAlternanceOffers, ApiError } from '../api/client.ts';
import type { PublicAlternanceOfferResponse } from '@sit/contract';
import Alert from '../components/ui/Alert.tsx';
import FavoriteButton from '../components/FavoriteButton.tsx';
import { loadSession } from '../auth/session.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { entityText, formatDate } from '../i18n/localize.ts';

export default function OffersPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<PublicAlternanceOfferResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const session = loadSession();
  const fav = useFavorites(session);
  const limit = 12;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listPublicAlternanceOffers({ limit, offset: 0 })
      .then((res) => {
        if (!active) return;
        setItems(res.data);
        setTotal(res.total);
        setOffset(res.data.length);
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
  }, [t]);

  async function loadMore() {
    const res = await listPublicAlternanceOffers({ limit, offset });
    setItems((prev) => [...prev, ...res.data]);
    setOffset((o) => o + res.data.length);
    setTotal(res.total);
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        {t('nav.offers')}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {t('catalog.offersTitle')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('catalog.offersSubtitle')}
      </p>
      {error && (
        <div className="mt-6">
          <Alert messages={[error]} />
        </div>
      )}
      {loading ? (
        <p className="mt-8 text-sm text-ink-500">{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <p className="mt-8 card p-6 text-sm text-ink-500">
          {t('catalog.noOffers')}
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((o) => {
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
                <article key={o.id} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                        {o.organizationSlug}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold">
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
                  <p className="mt-2 line-clamp-3 text-sm text-ink-500 dark:text-ink-300">
                    {desc}
                  </p>
                  <dl className="mt-4 space-y-1 text-xs text-ink-500 dark:text-ink-300">
                    <div>
                      <dt className="inline font-medium">
                        {t('catalog.type')}:{' '}
                      </dt>
                      <dd className="inline">{o.contractType}</dd>
                    </div>
                    <div>
                      <dt className="inline font-medium">
                        {t('catalog.location')}:{' '}
                      </dt>
                      <dd className="inline">{o.location || '-'}</dd>
                    </div>
                    <div>
                      <dt className="inline font-medium">
                        {t('catalog.deadline')}:{' '}
                      </dt>
                      <dd className="inline">
                        {formatDate(o.endDate, i18n.resolvedLanguage || 'fr')}
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex items-center justify-between">
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium ${o.isOpen ? 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300' : 'bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300'}`}
                    >
                      {o.isOpen ? t('common.open') : t('common.closed')}
                    </span>
                    <Link
                      to={`/organizations/${o.organizationSlug}/offers/${o.slug}`}
                      className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300"
                    >
                      {t('catalog.viewDetails')}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {items.length < total && (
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
