import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { getPublicAlternanceOffer, ApiError } from '../api/client.ts';
import type { PublicAlternanceOfferResponse } from '@sit/contract';
import Alert from '../components/ui/Alert.tsx';
import FavoriteButton from '../components/FavoriteButton.tsx';
import { loadSession } from '../auth/session.ts';
import { useFavorites } from '../hooks/useFavorites.ts';
import { entityText, formatDate } from '../i18n/localize.ts';

export default function OfferDetailPage() {
  const { slug, offerSlug } = useParams();
  const { t, i18n } = useTranslation();
  const [item, setItem] = useState<PublicAlternanceOfferResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const session = loadSession();
  const fav = useFavorites(session);
  useEffect(() => {
    if (!slug || !offerSlug) return;
    let active = true;
    getPublicAlternanceOffer(slug, offerSlug)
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
  }, [slug, offerSlug, t]);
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
  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to="/offers"
        className="text-sm font-medium text-brand-600 hover:underline dark:text-brand-300"
      >
        ← {t('nav.offers')}
      </Link>
      <div className="mt-4 card p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
              {item.organizationSlug}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold">
              {title}
            </h1>
          </div>
          {session && (
            <FavoriteButton
              active={fav.isFavorite('ALTERNANCE_OFFER', item.id)}
              onClick={() => void fav.toggle('ALTERNANCE_OFFER', item.id)}
            />
          )}
        </div>
        <p className="mt-4 whitespace-pre-wrap text-sm text-ink-600 dark:text-ink-300">
          {desc}
        </p>
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-500">{t('catalog.type')}</dt>
            <dd className="font-medium">{item.contractType}</dd>
          </div>
          <div>
            <dt className="text-ink-500">{t('catalog.location')}</dt>
            <dd className="font-medium">{item.location || '-'}</dd>
          </div>
          <div>
            <dt className="text-ink-500">{t('catalog.startDate')}</dt>
            <dd className="font-medium">
              {formatDate(item.startDate, i18n.resolvedLanguage || 'fr')}
            </dd>
          </div>
          <div>
            <dt className="text-ink-500">{t('catalog.deadline')}</dt>
            <dd className="font-medium">
              {formatDate(item.endDate, i18n.resolvedLanguage || 'fr')}
            </dd>
          </div>
        </dl>
        {item.skills?.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {item.skills.map((s) => (
              <span
                key={s}
                className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
