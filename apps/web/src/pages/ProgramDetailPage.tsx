import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { PublicProgramResponse } from '@sit/contract';
import { ApiError, getPublicProgram } from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join(' ');
  if (error instanceof Error) return error.message;
  return 'Unexpected error.';
}

export default function ProgramDetailPage() {
  const { t, i18n } = useTranslation();
  const { slug = '', programSlug = '' } = useParams();
  const [program, setProgram] = useState<PublicProgramResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
    getPublicProgram(slug, programSlug)
      .then((res) => {
        if (active) setProgram(res);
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
  }, [slug, programSlug]);

  if (loading)
    return (
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <p className="text-sm text-ink-500 dark:text-ink-300">
          {t('common.loading')}
        </p>
      </section>
    );
  if (error)
    return (
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <Alert messages={[error]} />
        <Link
          to={`/organizations/${slug}`}
          className={buttonClass('secondary', 'sm', 'mt-4')}
        >
          {t('discovery.backToOrg')}
        </Link>
      </section>
    );
  if (!program) return null;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to={`/organizations/${slug}`}
        className="text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300"
      >
        ← {t('discovery.backToOrg')}
      </Link>
      <div className="card mt-4 p-6 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
              {t('discovery.program')}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
              {program.title}
            </h1>
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
              {program.degree} · {program.level} · {program.field}
            </p>
          </div>
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${program.isOpen ? 'bg-sea-500/10 text-sea-700 dark:text-sea-500' : 'bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300'}`}
          >
            {program.isOpen
              ? t('discovery.applicationsOpen')
              : t('discovery.applicationsClosed')}
          </span>
        </div>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-ink-50 p-4 dark:bg-white/5">
            <dt className="text-xs uppercase tracking-[0.14em] text-ink-500 dark:text-ink-300">
              {t('discovery.applicationDeadline')}
            </dt>
            <dd className="mt-1 font-medium text-ink-900 dark:text-white">
              {formatDate(program.applicationDeadline)}
            </dd>
          </div>
          <div className="rounded-xl bg-ink-50 p-4 dark:bg-white/5">
            <dt className="text-xs uppercase tracking-[0.14em] text-ink-500 dark:text-ink-300">
              {t('discovery.teachingLanguage')}
            </dt>
            <dd className="mt-1 font-medium text-ink-900 dark:text-white">
              {program.teachingLanguage}
            </dd>
          </div>
          <div className="rounded-xl bg-ink-50 p-4 dark:bg-white/5">
            <dt className="text-xs uppercase tracking-[0.14em] text-ink-500 dark:text-ink-300">
              {t('discovery.tuition')}
            </dt>
            <dd className="mt-1 font-medium text-ink-900 dark:text-white">
              {program.tuitionFeeAmount
                ? `${program.tuitionFeeAmount} ${program.tuitionFeeCurrency ?? ''}`.trim()
                : t('discovery.notSpecified')}
            </dd>
          </div>
          <div className="rounded-xl bg-ink-50 p-4 dark:bg-white/5">
            <dt className="text-xs uppercase tracking-[0.14em] text-ink-500 dark:text-ink-300">
              {t('discovery.defaultLocale')}
            </dt>
            <dd className="mt-1 font-medium text-ink-900 dark:text-white">
              {program.defaultLocale.toUpperCase()}
            </dd>
          </div>
        </dl>
        <div className="mt-8 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
              {t('discovery.description')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
              {program.description || t('discovery.noDescription')}
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
              {t('discovery.eligibility')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
              {program.eligibilityCriteria}
            </p>
          </div>
          {program.translations.length > 0 && (
            <div>
              <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
                {t('discovery.availableTranslations')}
              </h2>
              <div className="mt-3 grid gap-3">
                {program.translations.map((tr) => (
                  <div
                    key={tr.locale}
                    className="rounded-xl border border-ink-200/70 p-4 dark:border-white/10"
                  >
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
                      {tr.locale.toUpperCase()}
                    </p>
                    <p className="mt-1 font-medium text-ink-900 dark:text-white">
                      {tr.title}
                    </p>
                    <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
                      {tr.description || t('discovery.noDescription')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
