import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { VerificationReviewQueueItem } from '@sit/contract';
import { getVerificationReviewQueue } from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import ReviewQueueTable from '../components/verification/ReviewQueueTable.tsx';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import { verificationErrorMessages } from '../lib/verification.ts';

export default function ReviewQueuePage() {
  const { t } = useTranslation();
  const session = useRequireSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [items, setItems] = useState<VerificationReviewQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const REVIEW_ROLES = new Set([
    'SUB_ADMINISTRATOR',
    'SUPER_ADMINISTRATOR',
    'PLATFORM_STAFF',
  ]);
  const allowed = REVIEW_ROLES.has(session?.account.role ?? '');

  useEffect(() => {
    if (!session || !allowed) return;
    let active = true;
    getVerificationReviewQueue(session.tokens.accessToken)
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch((error: unknown) => {
        if (active) setErrors(verificationErrorMessages(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken, allowed]);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          {t('verification.eyebrow')}
        </p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">
          {t('verification.reviewQueue')}
        </h1>
      </header>
      {!allowed ? (
        <Alert messages={[t('verification.reviewerOnly')]} />
      ) : (
        <>
          <Alert messages={errors} />
          {params.get('decided') === '1' ? (
            <div className="mb-6">
              <Alert
                tone="success"
                messages={[t('verification.decisionRecorded')]}
              />
            </div>
          ) : null}
          {loading ? (
            <p
              role="status"
              className="card p-6 text-sm text-ink-600 dark:text-ink-300"
            >
              {t('verification.loadingQueue')}
            </p>
          ) : (
            <ReviewQueueTable
              items={items}
              currentAccountId={session?.account.id ?? ''}
              onReview={(id) => navigate(`/review/${id}`)}
            />
          )}
        </>
      )}
    </section>
  );
}
