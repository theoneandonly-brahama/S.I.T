import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { getProgramRecommendations, ApiError } from '../api/client.ts';
import type { ProgramRecommendationResponse } from '@sit/contract';
import Alert from '../components/ui/Alert.tsx';
import { loadSession } from '../auth/session.ts';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import { entityText, formatDate } from '../i18n/localize.ts';

export default function RecommendationsPage() {
  const { t, i18n } = useTranslation();
  useRequireSession();
  const session = loadSession();
  const [items, setItems] = useState<ProgramRecommendationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    getProgramRecommendations(session.tokens.accessToken, 10)
      .then((r) => {
        if (active) setItems(r.data);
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
  }, [session?.tokens.accessToken, t]);
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        {t('nav.recommendations')}
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight">
        {t('recommendations.title')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('recommendations.subtitle')}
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
          {t('recommendations.empty')}
        </p>
      ) : (
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          {items.map((r) => {
            const p = r.program;
            const title = entityText(
              p,
              p.translations,
              'title',
              i18n.resolvedLanguage
            );
            return (
              <article key={p.id} className="card p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                  {p.organizationSlug}
                </p>
                <h2 className="mt-1 font-display text-lg font-semibold">
                  {title}
                </h2>
                <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
                  {p.level} · {p.degree} · {p.teachingLanguage}
                </p>
                <p className="mt-1 text-xs text-ink-500">
                  {t('catalog.deadline')}:{' '}
                  {formatDate(
                    p.applicationDeadline,
                    i18n.resolvedLanguage || 'fr'
                  )}
                </p>
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-500">
                    {t('recommendations.reasons')}
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-ink-600 dark:text-ink-300">
                    {r.reasons.map((reason, i) => (
                      <li key={i}>• {reason.reason}</li>
                    ))}
                  </ul>
                </div>
                {r.incompleteProfile.length > 0 && (
                  <div className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                    <p>{t('recommendations.incompleteProfile')}</p>
                    <Link
                      to="/profile"
                      className="mt-2 inline-block font-medium underline"
                    >
                      {t('recommendations.completeProfile')}
                    </Link>
                  </div>
                )}
                <div className="mt-4">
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
      )}
    </section>
  );
}
