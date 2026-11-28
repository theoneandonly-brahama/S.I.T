import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { VerificationReviewQueueItem } from '@sit/contract';
import { getVerificationReviewQueue } from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import ReviewDecisionPanel from '../components/verification/ReviewDecisionPanel.tsx';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import { verificationErrorMessages } from '../lib/verification.ts';

/** Direct-linkable decision route. A missing item means it is no longer pending. */
export default function ReviewDecisionPage() {
  const { t } = useTranslation();
  const session = useRequireSession();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [item, setItem] = useState<VerificationReviewQueueItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const REVIEW_ROLES = new Set(['SUB_ADMINISTRATOR', 'SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);
  const allowed = REVIEW_ROLES.has(session?.account.role ?? '');

  useEffect(() => {
    if (!session || !allowed || !id) {
      return;
    }
    let active = true;
    getVerificationReviewQueue(session.tokens.accessToken)
      .then((rows) => {
        if (!active) {
          return;
        }
        setItem(rows.find((row) => row.id === id) ?? null);
      })
      .catch((error: unknown) => {
        if (active) {
          setErrors(verificationErrorMessages(error));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken, allowed, id]);

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          Verification
        </p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{t('verification.decision')}</h1>
      </header>

      {!allowed ? (
        <Alert
          messages={[
            t('verification.reviewerOnly'),
          ]}
        />
      ) : (
        <>
          <Alert messages={errors} />
          {loading ? (
            <p
              role="status"
              className="card p-6 text-sm text-ink-600 dark:text-ink-300"
            >
              Loading the request…
            </p>
          ) : item ? (
            <ReviewDecisionPanel
              item={item}
              onDecided={() => navigate('/review?decided=1', { replace: true })}
            />
          ) : (
            <div className="card p-6">
              <h2 className="text-xl font-semibold">
                {t('verification.noLongerPending')}
              </h2>
              <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
                {t('verification.noLongerPendingDesc')}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
