import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { listPublicScholarships, ApiError } from '../api/client.ts';
import type { PublicScholarshipResponse } from '@sit/contract';
import Alert from '../components/ui/Alert.tsx';
import FavoriteButton from '../components/FavoriteButton.tsx';
import { loadSession } from '../auth/session.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { entityText, formatDate } from '../i18n/localize.ts';

export default function ScholarshipsPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<PublicScholarshipResponse[]>([]);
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
    listPublicScholarships({ limit, offset: 0 })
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
    const res = await listPublicScholarships({ limit, offset });
    setItems((p) => [...p, ...res.data]);
    setOffset((o) => o + res.data.length);
    setTotal(res.total);
  }
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        {t('nav.scholarships')}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {t('catalog.scholarshipsTitle')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('catalog.scholarshipsSubtitle')}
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
          {t('catalog.noScholarships')}
        </p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((s) => {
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
                <article key={s.id} className="card flex flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                        {s.organizationSlug || t('common.external')}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold">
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
                    {desc}
                  </p>
                  <div className="mt-3 flex gap-2 text-xs">
                    {s.isExternal && (
                      <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                        {t('common.external')}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-1 ${s.isOpen ? 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300' : 'bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300'}`}
                    >
                      {s.isOpen ? t('common.open') : t('common.closed')}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="text-ink-500">
                      {formatDate(s.closingDate, i18n.resolvedLanguage || 'fr')}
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
