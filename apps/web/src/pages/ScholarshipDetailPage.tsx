import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { getPublicScholarship, ApiError } from '../api/client.ts';
import type { PublicScholarshipResponse } from '@sit/contract';
import Alert from '../components/ui/Alert.tsx';
import FavoriteButton from '../components/FavoriteButton.tsx';
import { loadSession } from '../auth/session.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { entityText, formatDate } from '../i18n/localize.ts';

export default function ScholarshipDetailPage() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const [item, setItem] = useState<PublicScholarshipResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const session = loadSession();
  const fav = useFavorites(session);
  useEffect(() => {
    if (!slug) return;
    let active = true;
    getPublicScholarship(slug)
      .then((r) => {
        if (active) setItem(r);
      })
      .catch((e) => {
        if (active)
          setError(
            e instanceof ApiError ? e.messages.join(' ') : t('common.error')
          );
      });
    return () => {
      active = false;
    };
  }, [slug, t]);
  if (error)
    return (
      <section className="mx-auto max-w-4xl px-4 py-10">
        <Alert messages={[error]} />
      </section>
    );
  if (!item)
    return (
      <section className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm text-ink-500">{t('common.loading')}</p>
      </section>
    );
  const title = entityText(
    item,
    item.translations,
    'title',
    i18n.resolvedLanguage
  );
  const desc = entityText(
    item,
    item.translations,
    'description',
    i18n.resolvedLanguage
  );
  const eligibility = entityText(
    item,
    item.translations,
    'eligibilityCriteria',
    i18n.resolvedLanguage
  );
  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to="/scholarships"
        className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300"
      >
        ← {t('nav.scholarships')}
      </Link>
      <div className="mt-4 card p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
              {item.organizationSlug || t('common.external')}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold">
              {title}
            </h1>
          </div>
          {session && (
            <FavoriteButton
              active={fav.isFavorite('SCHOLARSHIP', item.id)}
              onClick={() => void fav.toggle('SCHOLARSHIP', item.id)}
            />
          )}
        </div>
        {item.isExternal && (
          <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-medium">{t('catalog.externalDisclaimer')}</p>
            {item.externalUrl && (
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block font-medium underline"
              >
                {t('catalog.externalLink')}
              </a>
            )}
          </div>
        )}
        <p className="mt-4 whitespace-pre-wrap text-sm text-ink-600 dark:text-ink-300">
          {desc}
        </p>
        <div className="mt-6">
          <h2 className="font-display text-lg font-semibold">
            {t('manage.eligibility')}
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink-600 dark:text-ink-300">
            {eligibility}
          </p>
        </div>
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-500">{t('manage.amount')}</dt>
            <dd className="font-medium">{item.amount || '-'}</dd>
          </div>
          <div>
            <dt className="text-ink-500">{t('manage.coverage')}</dt>
            <dd className="font-medium">{item.coverage || '-'}</dd>
          </div>
          <div>
            <dt className="text-ink-500">{t('manage.openingDate')}</dt>
            <dd className="font-medium">
              {formatDate(item.openingDate, i18n.resolvedLanguage || 'fr')}
            </dd>
          </div>
          <div>
            <dt className="text-ink-500">{t('manage.closingDate')}</dt>
            <dd className="font-medium">
              {formatDate(item.closingDate, i18n.resolvedLanguage || 'fr')}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
