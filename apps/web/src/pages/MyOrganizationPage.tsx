import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError, listOrganizations } from '../api/client.ts';
import type { OrganizationResponse } from '@sit/contract';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

const PLATFORM = new Set(['SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);

export default function MyOrganizationPage() {
  const { t } = useTranslation();
  const session = loadSession();
  const [orgs, setOrgs] = useState<OrganizationResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const isPlatform = session && PLATFORM.has(session.account.role);
  const isOrgUser = session?.account.role === 'UNIVERSITY_EMPLOYEE';

  useEffect(() => {
    if (!session) return;
    if (!isPlatform) {
      setLoading(false);
      return;
    }
    let active = true;
    listOrganizations(session.tokens.accessToken, { limit: 100, offset: 0 })
      .then((r) => {
        if (active) setOrgs(r.data);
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
  }, [session?.tokens.accessToken, isPlatform, t]);

  if (!session)
    return (
      <section className="mx-auto max-w-6xl px-4 py-10">
        <Alert messages={[t('common.authRequired')]} />
      </section>
    );

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
        {t('dashboard.orgOverview')}
      </p>
      <h1 className="mt-2 font-display text-3xl font-semibold">
        {t('nav.myOrganization')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('dashboard.manageOrg')}
      </p>
      {error && (
        <div className="mt-4">
          <Alert messages={[error]} />
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-ink-500">{t('common.loading')}</p>
      ) : isPlatform ? (
        <div className="mt-6 space-y-3">
          {orgs.map((o) => (
            <div
              key={o.id}
              className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{o.name}</p>
                <p className="text-xs text-ink-500">
                  {o.slug} · {o.status}
                </p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Link
                  to={`/admin/organizations/${o.slug}/manage`}
                  className="btn btn-secondary btn-sm"
                >
                  {t('common.edit')}
                </Link>
                <Link
                  to={`/admin/organizations/${o.slug}/offers`}
                  className="btn btn-secondary btn-sm"
                >
                  {t('manage.offers')}
                </Link>
                <Link
                  to={`/admin/organizations/${o.slug}/scholarships`}
                  className="btn btn-secondary btn-sm"
                >
                  {t('manage.scholarships')}
                </Link>
              </div>
            </div>
          ))}
        </div>
      ) : isOrgUser ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="card p-6">
            <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
              {t('dashboard.activeOrgs')}
            </h2>
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
              {t('dashboard.noMembershipDesc')}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/organizations"
                className={buttonClass('secondary', 'sm')}
              >
                {t('dashboard.viewOrganizations')}
              </Link>
              <Link to="/profile" className={buttonClass('secondary', 'sm')}>
                {t('nav.profile')}
              </Link>
            </div>
          </div>
          <div className="card p-6">
            <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
              {t('dashboard.quickActions')}
            </h2>
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
              {t('dashboard.noData')}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/search" className={buttonClass('secondary', 'sm')}>
                {t('nav.programs')}
              </Link>
              <Link to="/offers" className={buttonClass('secondary', 'sm')}>
                {t('nav.offers')}
              </Link>
              <Link
                to="/scholarships"
                className={buttonClass('secondary', 'sm')}
              >
                {t('nav.scholarships')}
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 card p-6 text-sm text-ink-500">
          {t('common.authRequired')}
        </div>
      )}
    </section>
  );
}
