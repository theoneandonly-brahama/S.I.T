import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PublicOrganizationListResponse } from '@sit/contract';
import { ApiError, listPublicOrganizations } from '../api/client.ts';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

const PAGE_SIZE = 12;
function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join(' ');
  if (error instanceof Error) return error.message;
  return 'Unexpected error.';
}

export default function OrganizationsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = loadSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const offset = Math.max(0, Number(searchParams.get('offset') ?? '0') || 0);
  const [data, setData] = useState<PublicOrganizationListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gatePopup, setGatePopup] = useState<{ x: number; y: number } | null>(
    null
  );
  const popupTimer = useRef<number | null>(null);

  function showGatePopup(e: React.MouseEvent, slug: string) {
    if (session) {
      navigate(`/organizations/${slug}`);
      return;
    }
    e.preventDefault();
    setGatePopup({ x: e.clientX, y: e.clientY });
    if (popupTimer.current) window.clearTimeout(popupTimer.current);
    popupTimer.current = window.setTimeout(() => setGatePopup(null), 2600);
  }
  useEffect(
    () => () => {
      if (popupTimer.current) window.clearTimeout(popupTimer.current);
    },
    []
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listPublicOrganizations({ limit: PAGE_SIZE, offset })
      .then((response) => {
        if (active) setData(response);
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [offset]);

  const total = data?.total ?? 0;
  const canPrev = offset > 0;
  const canNext = offset + PAGE_SIZE < total;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          {t('discovery.eyebrow')}
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl dark:text-white">
          {t('discovery.orgsTitle')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
          {t('discovery.orgsSubtitle')}
        </p>
      </div>
      {loading && (
        <p className="mt-8 text-sm text-ink-500 dark:text-ink-300">
          {t('discovery.loadingOrgs')}
        </p>
      )}
      {error && (
        <div className="mt-8">
          <Alert messages={[error]} />
        </div>
      )}
      {!loading && !error && data && data.data.length === 0 && (
        <div className="card mt-8 p-8 text-center">
          <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
            {t('discovery.noOrgs')}
          </h2>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
            {t('discovery.noOrgsDesc')}
          </p>
        </div>
      )}
      {!loading && !error && data && data.data.length > 0 && (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.data.map((org) => (
              <Link
                key={org.id}
                to={`/organizations/${org.slug}`}
                onClick={(e) => showGatePopup(e, org.slug)}
                className="card group block p-5 transition hover:border-brand-300 dark:hover:border-brand-500/40"
              >
                <div className="flex items-start gap-4">
                  {org.logoUrl ? (
                    <img
                      src={org.logoUrl}
                      alt={`${org.name} logo`}
                      className="h-14 w-14 rounded-xl border border-ink-200/70 object-cover bg-white dark:border-white/10"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-ink-200/70 bg-ink-50 text-sm font-semibold text-ink-500 dark:border-white/10 dark:bg-white/5 dark:text-ink-300">
                      {org.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-lg font-semibold text-ink-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-200">
                      {org.name}
                    </h2>
                    {org.location && (
                      <p className="mt-1 text-xs text-ink-500 dark:text-ink-300">
                        {org.location}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
                  {org.description || t('discovery.noDescription')}
                </p>
                {org.accreditations.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {org.accreditations.slice(0, 3).map((acc) => (
                      <span
                        key={acc}
                        className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-200"
                      >
                        {acc}
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
          <div className="mt-8 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-500 dark:text-ink-300">
              {t('discovery.showing', {
                from: offset + 1,
                to: Math.min(offset + data.data.length, total),
                total,
              })}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className={buttonClass('secondary', 'sm')}
                disabled={!canPrev}
                onClick={() =>
                  setSearchParams(
                    canPrev
                      ? { offset: String(Math.max(0, offset - PAGE_SIZE)) }
                      : {}
                  )
                }
              >
                {t('discovery.previous')}
              </button>
              <button
                type="button"
                className={buttonClass('secondary', 'sm')}
                disabled={!canNext}
                onClick={() =>
                  setSearchParams(
                    canNext ? { offset: String(offset + PAGE_SIZE) } : {}
                  )
                }
              >
                {t('discovery.next')}
              </button>
            </div>
          </div>
        </>
      )}
      {gatePopup && (
        <div
          className="pointer-events-none fixed z-[80] max-w-xs rounded-2xl border border-brand-200/80 bg-white/95 px-4 py-3 text-sm font-medium text-ink-800 shadow-xl backdrop-blur dark:border-brand-500/30 dark:bg-ink-900/95 dark:text-ink-100 animate-[fade-in_.18s_ease-out]"
          style={{
            left: Math.min(gatePopup.x + 12, window.innerWidth - 280),
            top: Math.min(gatePopup.y + 12, window.innerHeight - 96),
          }}
          role="status"
          aria-live="polite"
        >
          <span className="block text-brand-600 dark:text-brand-300 text-xs font-semibold uppercase tracking-[0.14em] mb-1">
            S.I.T
          </span>
          {t('discovery.authGatePopup')}
        </div>
      )}
    </section>
  );
}
