import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { OrganizationListResponse } from '@sit/contract';
import { ApiError, listOrganizations } from '../api/client.ts';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

const PAGE_SIZE = 20;
const PLATFORM_ROLES = new Set(['SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);
function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join(' ');
  if (error instanceof Error) return error.message;
  return 'Unexpected error.';
}

export default function AdminOrganizationsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [data, setData] = useState<OrganizationListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [lookup, setLookup] = useState('');

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    if (!PLATFORM_ROLES.has(session.account.role)) {
      navigate('/');
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    listOrganizations(session.tokens.accessToken, { limit: PAGE_SIZE, offset })
      .then((res) => {
        if (active) setData(res);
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
  }, [navigate, offset]);

  const total = data?.total ?? 0;
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
            {t('admin.eyebrow')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
            {t('admin.organizations')}
          </h1>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
            {t('admin.orgsDesc')}
          </p>
        </div>
        <Link
          to="/admin/organizations/new"
          className={buttonClass('primary', 'sm')}
        >
          {t('admin.createOrg')}
        </Link>
      </div>
      <form
        className="card mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          const slug = lookup.trim();
          if (slug)
            navigate(`/admin/organizations/${encodeURIComponent(slug)}/manage`);
        }}
      >
        <label className="flex-1 text-sm">
          <span className="mb-1 block text-ink-600 dark:text-ink-300">
            {t('admin.openBySlug')}
          </span>
          <input
            className="form-input"
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="organization-slug"
          />
        </label>
        <button type="submit" className={buttonClass('secondary', 'sm')}>
          {t('admin.open')}
        </button>
      </form>
      {loading && (
        <p className="mt-6 text-sm text-ink-500 dark:text-ink-300">
          {t('common.loading')}
        </p>
      )}
      {error && (
        <div className="mt-6">
          <Alert messages={[error]} />
        </div>
      )}
      {!loading && !error && data && (
        <>
          <div
            className="card mt-6 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label={t('admin.name')}
          >
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-ink-200/70 text-ink-500 dark:border-white/10 dark:text-ink-300">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('admin.name')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.slug')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.status')}</th>
                  <th className="px-4 py-3 font-medium">
                    {t('admin.updated')}
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((org) => (
                  <tr
                    key={org.id}
                    className="border-b border-ink-100 last:border-0 dark:border-white/5"
                  >
                    <td className="px-4 py-3 font-medium text-ink-900 dark:text-white">
                      {org.name}
                    </td>
                    <td className="px-4 py-3 text-ink-500 dark:text-ink-300">
                      {org.slug}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-medium text-ink-700 dark:bg-white/10 dark:text-ink-200">
                        {org.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-500 dark:text-ink-300">
                      {new Date(org.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/admin/organizations/${org.slug}/manage`}
                        className="text-brand-600 hover:underline dark:text-brand-300"
                      >
                        {t('admin.manage')}
                      </Link>
                    </td>
                  </tr>
                ))}
                {data.data.length === 0 && (
                  <tr>
                    <td
                      className="px-4 py-8 text-center text-ink-500 dark:text-ink-300"
                      colSpan={5}
                    >
                      {t('admin.noOrgs')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-sm text-ink-500 dark:text-ink-300">
              {t('admin.showing', {
                from: data.data.length === 0 ? 0 : offset + 1,
                to: Math.min(offset + data.data.length, total),
                total,
              })}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className={buttonClass('secondary', 'sm')}
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              >
                {t('common.previous')}
              </button>
              <button
                type="button"
                className={buttonClass('secondary', 'sm')}
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
              >
                {t('common.next')}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
