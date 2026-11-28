import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { UploadResponse } from '@sit/contract';
import {
  createVerificationRequest,
  listUploads,
  submitVerificationRequest,
} from '../../api/client.ts';
import { useRequireSession } from '../../hooks/useRequireSession.ts';
import {
  verificationErrorMessages,
  validateEvidenceSelection,
  VERIFICATION_SLOT_LABELS,
} from '../../lib/verification.ts';
import Alert from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';
import Stepper from '../ui/Stepper.tsx';
import StatusBadge from '../ui/StatusBadge.tsx';
import EvidenceSlotCard from './EvidenceSlotCard.tsx';

export interface VerificationStepperInitial {
  identityUploadId: string;
  diplomaUploadId: string;
  correlationId?: string;
  attemptCount?: number;
}

interface VerificationStepperProps {
  initial?: VerificationStepperInitial | null;
  requestId?: string | null;
  onSubmitted: () => void;
}

/** Three-step student journey for the first submission and every resubmission. */
export default function VerificationStepper({
  initial = null,
  requestId = null,
  onSubmitted,
}: VerificationStepperProps) {
  const { t } = useTranslation();
  const session = useRequireSession();
  const [uploads, setUploads] = useState<UploadResponse[]>([]);
  const [identityUploadId, setIdentityUploadId] = useState(
    initial?.identityUploadId ?? ''
  );
  const [diplomaUploadId, setDiplomaUploadId] = useState(
    initial?.diplomaUploadId ?? ''
  );
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) {
      return;
    }
    let active = true;
    listUploads(session.tokens.accessToken)
      .then((rows) => {
        if (active) {
          setUploads(rows);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrors(verificationErrorMessages(error));
        }
      });
    return () => {
      active = false;
    };
  }, [session?.tokens.accessToken]);

  const identityName = uploads.find(
    (row) => row.id === identityUploadId
  )?.originalName;
  const diplomaName = uploads.find(
    (row) => row.id === diplomaUploadId
  )?.originalName;

  function goToDetails() {
    const invalid = validateEvidenceSelection(
      identityUploadId,
      diplomaUploadId
    );
    setErrors(invalid);
    if (invalid.length === 0) {
      setStep(1);
    }
  }

  async function submit() {
    if (!session) {
      return;
    }
    setErrors([]);
    setBusy(true);
    try {
      const dto = { identityUploadId, diplomaUploadId };
      if (requestId) {
        await submitVerificationRequest(
          session.tokens.accessToken,
          requestId,
          dto
        );
      } else {
        await createVerificationRequest(session.tokens.accessToken, dto);
      }
      onSubmitted();
    } catch (error) {
      setErrors(verificationErrorMessages(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="card p-5 sm:p-7"
      aria-labelledby="verification-stepper-title"
    >
      <h2 id="verification-stepper-title" className="text-xl font-semibold">
        {requestId
          ? 'Resubmit verification evidence'
          : 'Submit verification evidence'}
      </h2>
      <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
        {t('verification.stepperDesc')}
      </p>

      <div className="mt-6 rounded-xl border border-ink-200 bg-ink-50 p-4 dark:border-white/10 dark:bg-white/5">
        <Stepper
          steps={[
            t('verification.chooseEvidence'),
            t('verification.checkDetails'),
            t('verification.submitStep'),
          ]}
          current={step}
        />
      </div>

      <div className="mt-6">
        <Alert messages={errors} />
      </div>

      {step === 0 ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <EvidenceSlotCard
            slot="IDENTITY"
            uploads={uploads}
            selectedId={identityUploadId}
            excludedId={diplomaUploadId || undefined}
            onSelect={setIdentityUploadId}
            onUploaded={(upload) =>
              setUploads((rows) =>
                rows.some((row) => row.id === upload.id)
                  ? rows
                  : [...rows, upload]
              )
            }
          />
          <EvidenceSlotCard
            slot="DIPLOMA"
            uploads={uploads}
            selectedId={diplomaUploadId}
            excludedId={identityUploadId || undefined}
            onSelect={setDiplomaUploadId}
            onUploaded={(upload) =>
              setUploads((rows) =>
                rows.some((row) => row.id === upload.id)
                  ? rows
                  : [...rows, upload]
              )
            }
          />
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end lg:col-span-2">
            <Button
              type="button"
              variant="secondary"
              onClick={goToDetails}
              disabled={!identityUploadId || !diplomaUploadId}
            >
              Continue
            </Button>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="mt-6 space-y-5">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-ink-200 p-4 dark:border-white/10">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                {VERIFICATION_SLOT_LABELS.IDENTITY}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium">
                {identityName ?? identityUploadId}
              </dd>
            </div>
            <div className="rounded-xl border border-ink-200 p-4 dark:border-white/10">
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                {VERIFICATION_SLOT_LABELS.DIPLOMA}
              </dt>
              <dd className="mt-1 break-words text-sm font-medium">
                {diplomaName ?? diplomaUploadId}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="neutral">
              {t('verification.attemptOf', {
                count: initial?.attemptCount ?? 0,
              })}
            </StatusBadge>
            <StatusBadge tone="neutral">
              {t('verification.correlationId')}:{' '}
              {initial?.correlationId ?? t('verification.assignedOnSubmit')}
            </StatusBadge>
            <StatusBadge tone="warning">
              {t('verification.flagsAdvisoryOnly')}
            </StatusBadge>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button type="button" onClick={() => setStep(2)}>
              Continue
            </Button>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-6 space-y-5">
          <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
            {requestId
              ? t('verification.submitResubmitAttempt')
              : t('verification.submitFirstAttempt')}
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep(1)}
              disabled={busy}
            >
              Back
            </Button>
            <Button type="button" onClick={submit} disabled={busy}>
              {busy
                ? t('verification.submitting')
                : requestId
                  ? t('verification.resubmit')
                  : t('verification.submitEvidence')}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
