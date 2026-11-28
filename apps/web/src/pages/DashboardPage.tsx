import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  getVerificationReviewQueue,
  listFavorites,
  listOrganizations,
  listScholarships,
  searchPublicPrograms,
} from '../api/client.ts';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

type Role = string | undefined;
const PLATFORM = new Set(['SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);
const ADMIN = new Set(['SUPER_ADMINISTRATOR', 'SUB_ADMINISTRATOR']);
const ORG = new Set(['UNIVERSITY_EMPLOYEE']);

function StatCard({
  label,
  value,
  to,
}: {
  label: string;
  value: string | number;
  to?: string;
}) {
  const body = (
    <div className="card group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-500/70 via-brand-400/40 to-transparent"
        aria-hidden="true"
      />
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-500 dark:text-ink-300">
        {label}
      </p>
      <p className="mt-2 font-display text-3xl font-semibold text-ink-900 dark:text-white">
        {value}
      </p>
    </div>
  );
  return to ? (
    <Link to={to} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

function Action({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className={buttonClass('secondary', 'sm')}>
      {label}
    </Link>
  );
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const session = loadSession();
  const role: Role = session?.account.role;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, number | string>>({});

  useEffect(() => {
    if (!session) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      const next: Record<string, number | string> = {};
      const tasks: Promise<void>[] = [];
      const token = session!.tokens.accessToken;
      if (PLATFORM.has(role || '') || role === 'SUB_ADMINISTRATOR') {
        tasks.push(
          listOrganizations(token, { limit: 1, offset: 0 })
            .then((r) => {
              next.organizations = r.total;
            })
            .catch(() => {})
        );
        tasks.push(
          listScholarships(token, { limit: 1, offset: 0 })
            .then((r) => {
              next.scholarships = r.total;
            })
            .catch(() => {})
        );
      }
      if (PLATFORM.has(role || '') || ADMIN.has(role || '')) {
        tasks.push(
          getVerificationReviewQueue(token)
            .then((r) => {
              next.pendingReviews = r.length;
            })
            .catch(() => {})
        );
      }
      if (ORG.has(role || '')) {
        // Org-scoped stats are best-effort; My Organization page gives detailed management.
        next.orgHint = 1;
      }
      if (role === 'STUDENT') {
        tasks.push(
          listFavorites(token, { limit: 1, offset: 0 })
            .then((r) => {
              next.favorites = r.total;
            })
            .catch(() => {})
        );
        tasks.push(
          searchPublicPrograms({ limit: 1 })
            .then((r) => {
              next.programs = r.nextCursor ? '1+' : r.data.length;
            })
            .catch(() => {})
        );
      }
      try {
        await Promise.all(tasks);
      } catch (e) {
        if (active)
          setError(
            e instanceof ApiError ? e.messages.join(' ') : t('common.error')
          );
      }
      if (active) {
        setStats(next);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken, role, t]);

  const title = useMemo(() => {
    if (PLATFORM.has(role || '')) return t('dashboard.platformOverview');
    if (role === 'SUB_ADMINISTRATOR') return t('dashboard.adminOverview');
    if (ORG.has(role || '')) return t('dashboard.orgOverview');
    return t('dashboard.overview');
  }, [role, t]);

  if (!session) return <Navigate to="/login" replace />;

  const isPrivileged =
    PLATFORM.has(role || '') || ADMIN.has(role || '') || ORG.has(role || '');

  return (
    <section className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div
        className="ambient-blob -top-10 right-0 h-56 w-56 bg-brand-300/20 dark:bg-brand-500/10"
        style={{ animation: 'float-slow 16s ease-in-out infinite' }}
        aria-hidden="true"
      />
      <div className="relative overflow-hidden rounded-3xl border border-ink-200/70 bg-gradient-to-br from-white via-white to-brand-50/60 p-6 shadow-sm dark:border-white/10 dark:from-white/[0.04] dark:via-white/[0.03] dark:to-brand-500/10 sm:p-8">
        <div
          className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/10 blur-2xl"
          aria-hidden="true"
        />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          {t('dashboard.title')}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-500 dark:text-ink-300">
          {t('dashboard.welcome')}
          {session.account.email ? `, ${session.account.email}` : ''}
        </p>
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
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {(PLATFORM.has(role || '') || role === 'SUB_ADMINISTRATOR') && (
              <StatCard
                label={t('dashboard.statsOrganizations')}
                value={stats.organizations ?? '—'}
                to={
                  PLATFORM.has(role || '') ? '/admin/organizations' : undefined
                }
              />
            )}
            {(PLATFORM.has(role || '') || role === 'SUB_ADMINISTRATOR') && (
              <StatCard
                label={t('dashboard.statsScholarships')}
                value={stats.scholarships ?? '—'}
                to={
                  PLATFORM.has(role || '') ? '/admin/scholarships' : undefined
                }
              />
            )}
            {(PLATFORM.has(role || '') || ADMIN.has(role || '')) && (
              <StatCard
                label={t('dashboard.statsPendingReviews')}
                value={stats.pendingReviews ?? '—'}
                to="/review"
              />
            )}
            {role === 'STUDENT' && (
              <StatCard
                label={t('dashboard.statsFavorites')}
                value={stats.favorites ?? '—'}
                to="/favorites"
              />
            )}
            {role === 'STUDENT' && (
              <StatCard
                label={t('dashboard.statsPrograms')}
                value={stats.programs ?? '—'}
                to="/search"
              />
            )}
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <div className="card p-6 lg:col-span-2">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
                {t('dashboard.quickActions')}
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {PLATFORM.has(role || '') && (
                  <Action
                    to="/admin/organizations"
                    label={t('dashboard.openAdminOrgs')}
                  />
                )}
                {PLATFORM.has(role || '') && (
                  <Action
                    to="/admin/scholarships"
                    label={t('dashboard.openAdminScholarships')}
                  />
                )}
                {(PLATFORM.has(role || '') || ADMIN.has(role || '')) && (
                  <Action to="/review" label={t('dashboard.openReviewQueue')} />
                )}
                {ORG.has(role || '') && (
                  <Action
                    to="/admin/my-organization"
                    label={t('dashboard.openMyOrg')}
                  />
                )}
                {role === 'STUDENT' && (
                  <Action to="/search" label={t('nav.programs')} />
                )}
                {role === 'STUDENT' && (
                  <Action to="/favorites" label={t('nav.favorites')} />
                )}
                {role === 'STUDENT' && (
                  <Action to="/profile" label={t('nav.profile')} />
                )}
                <Action
                  to="/organizations"
                  label={t('dashboard.viewOrganizations')}
                />
                <Action to="/opportunities" label={t('nav.opportunities')} />
              </div>
            </div>
            <div className="card p-6">
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
                {t('dashboard.overview')}
              </h2>
              <p className="mt-3 text-sm text-ink-500 dark:text-ink-300">
                {ORG.has(role || '')
                  ? t('dashboard.orgOverview')
                  : PLATFORM.has(role || '')
                    ? t('dashboard.platformOverview')
                    : role === 'SUB_ADMINISTRATOR'
                      ? t('dashboard.adminOverview')
                      : t('dashboard.welcome')}
              </p>
              {ORG.has(role || '') && (
                <p className="mt-3 text-sm text-ink-500 dark:text-ink-300">
                  {t('dashboard.noData')}
                </p>
              )}
            </div>
          </div>

          {!isPrivileged && role !== 'STUDENT' && (
            <div className="mt-8 card p-6">
              <p className="text-sm text-ink-500">{t('dashboard.noData')}</p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
