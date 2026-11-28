import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError, getMyVerificationStatus } from '../api/client.ts';
import VerificationStepper, {
  type VerificationStepperInitial,
} from '../components/verification/VerificationStepper.tsx';
import Alert from '../components/ui/Alert.tsx';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import { verificationErrorMessages } from '../lib/verification.ts';

interface SubmitLocationState {
  requestId?: string;
  initial?: VerificationStepperInitial;
}

/** Student submission route. An existing request always goes to status first. */
export default function VerificationSubmitPage() {
  const { t } = useTranslation();
  const session = useRequireSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const state = (location.state ?? {}) as SubmitLocationState;

  useEffect(() => {
    if (!session) {
      return;
    }
    if (state.requestId) {
      setChecking(false);
      return;
    }
    let active = true;
    getMyVerificationStatus(session.tokens.accessToken)
      .then(() => {
        if (active) {
          navigate('/verification/status?from=submit', { replace: true });
        }
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setChecking(false);
          return;
        }
        setErrors(verificationErrorMessages(error));
        setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken, navigate, state.requestId]);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          Verification
        </p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">
          {t('verification.evidenceSubmission')}
        </h1>
      </header>

      <Alert messages={errors} />
      {checking ? (
        <p
          role="status"
          className="card p-6 text-sm text-ink-600 dark:text-ink-300"
        >
          {t('verification.checkingExisting')}
        </p>
      ) : (
        <VerificationStepper
          initial={state.initial ?? null}
          requestId={state.requestId ?? null}
          onSubmitted={() =>
            navigate('/verification/status?submitted=1', { replace: true })
          }
        />
      )}
    </section>
  );
}
