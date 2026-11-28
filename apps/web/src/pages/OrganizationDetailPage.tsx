import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type {
  PublicOrganizationResponse,
  PublicProgramListResponse,
} from '@sit/contract';
import {
  ApiError,
  getPublicOrganization,
  listPublicPrograms,
} from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join(' ');
  if (error instanceof Error) return error.message;
  return 'Unexpected error.';
}

export default function OrganizationDetailPage() {
  const { t, i18n } = useTranslation();
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const field = searchParams.get('field') ?? '';
  const level = searchParams.get('level') ?? '';
  const degree = searchParams.get('degree') ?? '';
  const [org, setOrg] = useState<PublicOrganizationResponse | null>(null);
  const [programs, setPrograms] = useState<PublicProgramListResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locale, setLocale] = useState<'fr' | 'en' | 'ar'>('fr');

  const formatDate = (iso: string | null) => {
    if (!iso) return t('discovery.notSpecified');
    const d = new Date(iso);
    return Number.isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString(i18n.resolvedLanguage || 'fr');
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getPublicOrganization(slug),
      listPublicPrograms(slug, {
        limit: 50,
        offset: 0,
        field: field || undefined,
        level: level || undefined,
        degree: degree || undefined,
      }),
    ])
      .then(([orgRes, progRes]) => {
        if (!active) return;
        setOrg(orgRes);
        setLocale(orgRes.defaultLocale);
        setPrograms(progRes);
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
  }, [slug, field, level, degree]);

  function applyFilters(formData: FormData) {
    const next: Record<string, string> = {};
    for (const key of ['field', 'level', 'degree'] as const) {
      const v = String(formData.get(key) ?? '').trim();
      if (v) next[key] = v;
    }
    setSearchParams(next);
  }

  if (loading)
    return (
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="text-sm text-ink-500 dark:text-ink-300">
          {t('discovery.loadingOrg')}
        </p>
      </section>
    );
  if (error)
    return (
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Alert messages={[error]} />
        <Link
          to="/organizations"
          className={buttonClass('secondary', 'sm', 'mt-4')}
        >
          {t('discovery.backToOrgs')}
        </Link>
      </section>
    );
  if (!org) return null;
  const translation =
    org.translations.find((x) => x.locale === locale) ??
    org.translations.find((x) => x.locale === org.defaultLocale);
  const displayName = translation?.name || org.name;
  const displayDescription = translation?.description ?? org.description;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to="/organizations"
        className="text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300"
      >
        ← {t('discovery.backToOrgs')}
      </Link>
      <div className="card mt-4 p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          {org.logoUrl ? (
            <img
              src={org.logoUrl}
              alt={`${displayName} logo`}
              className="h-20 w-20 rounded-2xl border border-ink-200/70 object-cover bg-white dark:border-white/10"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-ink-200/70 bg-ink-50 text-xl font-semibold text-ink-500 dark:border-white/10 dark:bg-white/5 dark:text-ink-300">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                {t('discovery.organization')}
              </p>
              {org.translations.length > 1 && (
                <label className="text-xs text-ink-500 dark:text-ink-300">
                  <span className="sr-only">{t('discovery.language')}</span>
                  <select
                    className="form-input py-1 text-xs"
                    value={locale}
                    onChange={(e) =>
                      setLocale(e.target.value as 'fr' | 'en' | 'ar')
                    }
                  >
                    {org.translations.map((tr) => (
                      <option key={tr.locale} value={tr.locale}>
                        {tr.locale.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
              {displayName}
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-500 dark:text-ink-300">
              {displayDescription || t('discovery.noDescription')}
            </p>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-ink-500 dark:text-ink-300">
                  {t('discovery.location')}
                </dt>
                <dd className="font-medium text-ink-900 dark:text-white">
                  {org.location || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-ink-500 dark:text-ink-300">
                  {t('discovery.contact')}
                </dt>
                <dd className="font-medium text-ink-900 dark:text-white">
                  {org.contactEmail || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-ink-500 dark:text-ink-300">
                  {t('discovery.website')}
                </dt>
                <dd className="font-medium text-ink-900 dark:text-white">
                  {org.websiteUrl ? (
                    <a
                      href={org.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-brand-600 hover:underline dark:text-brand-300"
                    >
                      {t('discovery.visitWebsite')}
                    </a>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-ink-500 dark:text-ink-300">
                  {t('discovery.published')}
                </dt>
                <dd className="font-medium text-ink-900 dark:text-white">
                  {formatDate(org.publishedAt)}
                </dd>
              </div>
            </dl>
            {org.accreditations.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {org.accreditations.map((acc) => (
                  <span
                    key={acc}
                    className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-200"
                  >
                    {acc}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink-900 dark:text-white">
            {t('discovery.publishedPrograms')}
          </h2>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
            {t('discovery.publishedProgramsDesc')}
          </p>
        </div>
      </div>
      <form
        className="card mt-4 grid gap-3 p-4 sm:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters(new FormData(e.currentTarget));
        }}
      >
        <label className="text-sm">
          <span className="mb-1 block text-ink-600 dark:text-ink-300">
            {t('discovery.field')}
          </span>
          <input name="field" defaultValue={field} className="form-input" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink-600 dark:text-ink-300">
            {t('discovery.level')}
          </span>
          <input name="level" defaultValue={level} className="form-input" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-ink-600 dark:text-ink-300">
            {t('discovery.degree')}
          </span>
          <input name="degree" defaultValue={degree} className="form-input" />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className={buttonClass('primary', 'sm')}>
            {t('discovery.apply')}
          </button>
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            onClick={() => setSearchParams({})}
          >
            {t('discovery.reset')}
          </button>
        </div>
      </form>
      {!programs || programs.data.length === 0 ? (
        <div className="card mt-4 p-8 text-center text-sm text-ink-500 dark:text-ink-300">
          {t('discovery.noPrograms')}
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {programs.data.map((program) => (
            <Link
              key={program.id}
              to={`/organizations/${org.slug}/programs/${program.slug}`}
              className="card block p-5 transition hover:border-brand-300 dark:hover:border-brand-500/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
                    {program.title}
                  </h3>
                  <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
                    {program.degree} · {program.level} · {program.field}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${program.isOpen ? 'bg-sea-500/10 text-sea-700 dark:text-sea-500' : 'bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300'}`}
                >
                  {program.isOpen ? t('discovery.open') : t('discovery.closed')}
                </span>
              </div>
              <p className="mt-3 line-clamp-3 text-sm text-ink-500 dark:text-ink-300">
                {program.description || t('discovery.noDescription')}
              </p>
              <dl className="mt-4 grid gap-2 text-xs text-ink-500 dark:text-ink-300 sm:grid-cols-3">
                <div>
                  <dt>{t('discovery.deadline')}</dt>
                  <dd className="font-medium text-ink-800 dark:text-ink-100">
                    {formatDate(program.applicationDeadline)}
                  </dd>
                </div>
                <div>
                  <dt>{t('discovery.teachingLanguage')}</dt>
                  <dd className="font-medium text-ink-800 dark:text-ink-100">
                    {program.teachingLanguage}
                  </dd>
                </div>
                <div>
                  <dt>{t('discovery.tuition')}</dt>
                  <dd className="font-medium text-ink-800 dark:text-ink-100">
                    {program.tuitionFeeAmount
                      ? `${program.tuitionFeeAmount} ${program.tuitionFeeCurrency ?? ''}`.trim()
                      : '—'}
                  </dd>
                </div>
              </dl>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
