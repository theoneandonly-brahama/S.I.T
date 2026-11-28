import { Link, Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import PageIllustration from '../components/PageIllustration.tsx';
import { loadSession } from '../auth/session.ts';
import {
  ArrowRightIcon,
  CheckIcon,
  CompassIcon,
  FileTextIcon,
  GlobeIcon,
  GraduationCapIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '../components/ui/Icons.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

const PRIVILEGED = new Set([
  'SUPER_ADMINISTRATOR',
  'PLATFORM_STAFF',
  'SUB_ADMINISTRATOR',
  'UNIVERSITY_EMPLOYEE',
]);

export default function HomePage() {
  const { t } = useTranslation();
  const session = loadSession();
  if (session && PRIVILEGED.has(session.account.role))
    return <Navigate to="/dashboard" replace />;

  const features = [
    {
      title: t('home.f1Title'),
      description: t('home.f1Desc'),
      icon: CompassIcon,
    },
    {
      title: t('home.f2Title'),
      description: t('home.f2Desc'),
      icon: GraduationCapIcon,
    },
    {
      title: t('home.f3Title'),
      description: t('home.f3Desc'),
      icon: SparklesIcon,
    },
    {
      title: t('home.f4Title'),
      description: t('home.f4Desc'),
      icon: FileTextIcon,
    },
    {
      title: t('home.f5Title'),
      description: t('home.f5Desc'),
      icon: GlobeIcon,
    },
    {
      title: t('home.f6Title'),
      description: t('home.f6Desc'),
      icon: ShieldCheckIcon,
    },
  ];
  const steps = [
    { title: t('home.s1Title'), description: t('home.s1Desc') },
    { title: t('home.s2Title'), description: t('home.s2Desc') },
    { title: t('home.s3Title'), description: t('home.s3Desc') },
  ];
  const snapshot = [
    {
      label: t('home.snapshot1Label'),
      value: t('home.snapshot1Value'),
      icon: CheckIcon,
      tone: 'text-sea-500',
    },
    {
      label: t('home.snapshot2Label'),
      value: t('home.snapshot2Value'),
      icon: FileTextIcon,
      tone: 'text-brand-600',
    },
    {
      label: t('home.snapshot3Label'),
      value: t('home.snapshot3Value'),
      icon: CompassIcon,
      tone: 'text-brand-500',
    },
  ];

  return (
    <div className="relative overflow-hidden">
      <div
        className="ambient-blob -top-24 -left-16 h-72 w-72 bg-brand-300/40 dark:bg-brand-500/20"
        style={{ animation: 'float-slow 14s ease-in-out infinite' }}
        aria-hidden="true"
      />
      <div
        className="ambient-blob top-32 right-[-6rem] h-80 w-80 bg-sea-500/20 dark:bg-sea-500/10"
        style={{ animation: 'float-slower 18s ease-in-out infinite' }}
        aria-hidden="true"
      />
      <div
        className="ambient-blob bottom-40 left-1/3 h-64 w-64 bg-brand-200/30 dark:bg-brand-400/10"
        style={{ animation: 'float-slow 16s ease-in-out infinite reverse' }}
        aria-hidden="true"
      />
      <PageIllustration multiple />
      <section className="relative mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 md:pb-24 md:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
            <SparklesIcon className="h-3.5 w-3.5" />
            {t('home.badge')}
          </span>
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight text-ink-900 sm:text-5xl md:text-6xl dark:text-white">
            {t('home.title')}{' '}
            <span className="text-gradient">{t('home.titleHighlight')}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-500 sm:text-lg dark:text-ink-300">
            {t('home.subtitle')}
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {session ? (
              <Link to="/profile" className={buttonClass('primary')}>
                {t('home.goToProfile')}
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/register" className={buttonClass('primary')}>
                  {t('home.createAccount')}
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
                <Link to="/login" className={buttonClass('secondary')}>
                  {t('home.signIn')}
                </Link>
              </>
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-ink-500 dark:text-ink-300">
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-sea-500" />
              {t('home.trust1')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-sea-500" />
              {t('home.trust2')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="h-3.5 w-3.5 text-sea-500" />
              {t('home.trust3')}
            </span>
          </div>
        </div>
      </section>

      {session?.account.role === 'STUDENT' && (
        <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
          <div className="card p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                {t('home.dashboardBadge')}
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink-900 dark:text-white">
                {t('home.dashboardTitle')}
              </h2>
              <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
                {t('home.dashboardSubtitle')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/search" className={buttonClass('primary', 'sm')}>
                {t('nav.programs')}
              </Link>
              <Link to="/favorites" className={buttonClass('secondary', 'sm')}>
                {t('nav.favorites')}
              </Link>
              <Link to="/profile" className={buttonClass('secondary', 'sm')}>
                {t('nav.profile')}
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
            {t('home.featuresBadge')}
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl dark:text-white">
            {t('home.featuresTitle')}
          </h2>
          <p className="mt-4 text-base text-ink-500 dark:text-ink-300">
            {t('home.featuresSubtitle')}
          </p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <article key={f.title} className="card card-hover group p-6">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-500/15 dark:text-brand-300 dark:group-hover:bg-brand-500 dark:group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-ink-900 dark:text-white">
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
                  {f.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-ink-200/70 bg-white/60 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
                {t('home.howBadge')}
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 sm:text-4xl dark:text-white">
                {t('home.howTitle')}
              </h2>
              <p className="mt-4 max-w-lg text-base text-ink-500 dark:text-ink-300">
                {t('home.howSubtitle')}
              </p>
              <ol className="mt-10 space-y-8">
                {steps.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-semibold text-ink-900 dark:text-white">
                        {s.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-300">
                        {s.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="card p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-500 dark:text-ink-300">
                {t('home.snapshotTitle')}
              </p>
              <p className="mt-3 font-display text-xl font-semibold text-ink-900 dark:text-white">
                {t('home.snapshotDesc')}
              </p>
              <ul className="mt-6 space-y-3">
                {snapshot.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.label}
                      className="flex items-center justify-between rounded-xl border border-ink-200/70 bg-ink-50/60 px-4 py-3 dark:border-white/10 dark:bg-white/5"
                    >
                      <span className="inline-flex items-center gap-3 text-sm font-medium text-ink-700 dark:text-ink-200">
                        <Icon className={`h-4 w-4 ${item.tone}`} />
                        {item.label}
                      </span>
                      <span className="text-sm font-semibold text-ink-900 dark:text-white">
                        {item.value}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
