import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { VerificationStatusResponse } from '@sit/contract';
import { ApiError, getMyVerificationStatus } from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import Button from '../components/ui/Button.tsx';
import StatusBadge from '../components/ui/StatusBadge.tsx';
import VerificationStatusView from '../components/verification/VerificationStatusView.tsx';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import {
  latestStudentEvidence,
  verificationErrorMessages,
} from '../lib/verification.ts';

export default function VerificationStatusPage() {
  const { t } = useTranslation();
  const session = useRequireSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<VerificationStatusResponse | null>(null);
  const [missing, setMissing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    getMyVerificationStatus(session.tokens.accessToken)
      .then((row) => {
        if (active) {
          setStatus(row);
          setMissing(false);
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 404) {
          setStatus(null);
          setMissing(true);
        } else setErrors(verificationErrorMessages(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken]);

  function resubmit() {
    if (!status) return;
    const current = latestStudentEvidence(status.evidence);
    const identity = current.find((row) => row.slot === 'IDENTITY');
    const diploma = current.find((row) => row.slot === 'DIPLOMA');
    navigate('/verification/submit', {
      state: {
        requestId: status.id,
        initial: {
          identityUploadId: identity?.uploadId ?? '',
          diplomaUploadId: diploma?.uploadId ?? '',
          correlationId: status.correlationId,
          attemptCount: status.attemptCount,
        },
      },
    });
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
            {t('verification.eyebrow')}
          </p>
          <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">
            {t('verification.myVerification')}
          </h1>
        </div>
        {status ? (
          <StatusBadge tone="neutral">
            {t('verification.studentView')}
          </StatusBadge>
        ) : null}
      </header>
      <Alert messages={errors} />
      {params.get('submitted') === '1' ? (
        <div className="mb-6">
          <Alert tone="success" messages={[t('verification.submitted')]} />
        </div>
      ) : null}
      {params.get('from') === 'submit' ? (
        <div className="mb-6">
          <Alert messages={[t('verification.alreadyExists')]} />
        </div>
      ) : null}
      {loading ? (
        <p
          role="status"
          className="card p-6 text-sm text-ink-600 dark:text-ink-300"
        >
          {t('verification.loading')}
        </p>
      ) : missing ? (
        <div className="card flex flex-col items-start gap-5 p-6">
          <div>
            <h2 className="text-xl font-semibold">
              {t('verification.noRequest')}
            </h2>
            <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
              {t('verification.noRequestDesc')}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => navigate('/verification/submit')}
          >
            {t('verification.start')}
          </Button>
        </div>
      ) : status ? (
        <VerificationStatusView status={status} onResubmit={resubmit} />
      ) : null}
    </section>
  );
}
