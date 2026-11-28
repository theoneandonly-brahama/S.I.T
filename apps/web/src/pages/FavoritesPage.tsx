import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { loadSession } from '../auth/session.ts';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { resolveFavorites } from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';

type Resolved = {
  name: string | null;
  href: string | null;
  available: boolean;
};
const CACHE_KEY = 'sit:favorites:resolved';
function loadCache(): Record<string, Resolved> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as Record<
      string,
      Resolved
    >;
  } catch {
    return {};
  }
}
function saveCache(map: Record<string, Resolved>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export default function FavoritesPage() {
  const { t } = useTranslation();
  useRequireSession();
  const session = loadSession();
  const fav = useFavorites(session);
  const [resolved, setResolved] = useState<Record<string, Resolved>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function run() {
      if (!session || fav.favorites.length === 0) {
        if (active) setResolved({});
        return;
      }
      try {
        const res = await resolveFavorites(
          session.tokens.accessToken,
          fav.favorites.map((f) => f.id)
        );
        const cache = loadCache();
        const map: Record<string, Resolved> = {};
        for (const item of res.data) {
          const key = `${item.targetType}:${item.targetId}`;
          if (item.available) {
            map[item.favoriteId] = {
              name: item.name,
              href: item.href,
              available: true,
            };
            cache[key] = { name: item.name, href: item.href, available: true };
          } else {
            const cached = cache[key];
            map[item.favoriteId] = cached
              ? { ...cached, available: false }
              : { name: null, href: null, available: false };
          }
        }
        saveCache(cache);
        if (active) setResolved(map);
      } catch (e: unknown) {
        if (active)
          setError(e instanceof Error ? e.message : t('common.error'));
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [fav.favorites, session?.tokens.accessToken, t]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        {t('nav.favorites')}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {t('favorites.title')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('favorites.subtitle')}
      </p>
      {error && (
        <div className="mt-6">
          <Alert messages={[error]} />
        </div>
      )}
      {fav.loading ? (
        <p className="mt-8 text-sm text-ink-500">{t('common.loading')}</p>
      ) : fav.favorites.length === 0 ? (
        <p className="mt-8 card p-6 text-sm text-ink-500">
          {t('favorites.empty')}
        </p>
      ) : (
        <div className="mt-8 space-y-3">
          {fav.favorites.map((f) => {
            const r = resolved[f.id];
            const fallbackKey =
              f.targetType === 'ALTERNANCE_OFFER'
                ? 'Offer'
                : f.targetType === 'SCHOLARSHIP'
                  ? 'Scholarship'
                  : f.targetType === 'ORGANIZATION'
                    ? 'Organization'
                    : 'Program';
            return (
              <div
                key={f.id}
                className="card flex items-center justify-between gap-4 p-4"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                    {t(`favorites.target${fallbackKey}`)}
                  </p>
                  <p className="font-medium">
                    {r?.name || t(`favorites.target${fallbackKey}`)}
                  </p>
                  {r && !r.available && (
                    <p className="text-xs text-amber-600 dark:text-amber-300">
                      {t('favorites.unavailable')}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  {r?.href && r.available && (
                    <Link to={r.href} className="btn btn-secondary btn-sm">
                      {t('common.view')}
                    </Link>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void fav.toggle(f.targetType, f.targetId)}
                  >
                    {t('favorites.remove')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
