import type {
  StudentVerificationEvidenceResponse,
  VerificationStatusResponse,
} from '@sit/contract';
import { VERIFICATION_REJECTION_CATEGORY_LABELS } from '@sit/contract';
import { useTranslation } from 'react-i18next';
import {
  formatVerificationDate,
  VERIFICATION_SLOT_LABELS,
  VERIFICATION_STATE_TONES,
} from '../../lib/verification.ts';
import Button from '../ui/Button.tsx';
import StatusBadge from '../ui/StatusBadge.tsx';

interface VerificationStatusViewProps {
  status: VerificationStatusResponse;
  onResubmit: () => void;
}

function groupByAttempt(
  evidence: readonly StudentVerificationEvidenceResponse[]
): Array<{ attempt: number; rows: StudentVerificationEvidenceResponse[] }> {
  const groups = new Map<number, StudentVerificationEvidenceResponse[]>();
  for (const row of evidence) {
    const existing = groups.get(row.attemptNumber) ?? [];
    existing.push(row);
    groups.set(row.attemptNumber, existing);
  }
  return [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([attempt, rows]) => ({ attempt, rows }));
}

export default function VerificationStatusView({
  status,
  onResubmit,
}: VerificationStatusViewProps) {
  const { t } = useTranslation();
  const canResubmit = status.state === 'rejected' && status.attemptCount < 3;
  const history = groupByAttempt(status.evidence);

  return (
    <div className="space-y-6">
      <section
        className="card p-5 sm:p-6"
        aria-labelledby="verification-status-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2
              id="verification-status-title"
              className="text-xl font-semibold"
            >
              {t('verification.statusTitle')}
            </h2>
            <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
              {t('verification.exactLabel')}{' '}
              <strong>{status.stateLabel}</strong>
            </p>
          </div>
          <StatusBadge tone={VERIFICATION_STATE_TONES[status.state]}>
            {status.stateLabel}
          </StatusBadge>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              {t('verification.attempt')}
            </dt>
            <dd className="mt-1 text-sm font-medium">
              {t('verification.attemptOf', { count: status.attemptCount })}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              {t('verification.correlationId')}
            </dt>
            <dd className="mt-1 break-all font-mono text-xs">
              {status.correlationId}
            </dd>
          </div>
        </dl>

        {status.rejectionReason ? (
          <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
            <h3 className="text-sm font-semibold text-brand-700 dark:text-brand-200">
              {
                VERIFICATION_REJECTION_CATEGORY_LABELS[
                  status.rejectionReason.category
                ]
              }
            </h3>
            <p className="mt-1 whitespace-pre-wrap text-sm text-brand-700 dark:text-brand-200">
              {status.rejectionReason.detail}
            </p>
          </div>
        ) : null}

        {canResubmit ? (
          <div className="mt-6">
            <Button type="button" onClick={onResubmit}>
              {t('verification.resubmit')}
            </Button>
          </div>
        ) : null}
        {status.state === 'exhausted' ? (
          <p className="mt-6 text-sm text-brand-600 dark:text-brand-300">
            {t('verification.exhausted')}
          </p>
        ) : null}
      </section>

      <section
        className="card p-5 sm:p-6"
        aria-labelledby="evidence-history-title"
      >
        <h2 id="evidence-history-title" className="text-xl font-semibold">
          {t('verification.evidenceHistory')}
        </h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-ink-500 dark:text-ink-400">
            {t('verification.noEvidence')}
          </p>
        ) : (
          <div className="mt-5 space-y-5">
            {history.map(({ attempt, rows }) => (
              <div
                key={attempt}
                className="rounded-xl border border-ink-200 p-4 dark:border-white/10"
              >
                <h3 className="text-sm font-semibold">
                  {t('verification.attemptN', { n: attempt })}
                </h3>
                <ul className="mt-3 space-y-3">
                  {rows.map((row) => (
                    <li key={`${row.attemptNumber}-${row.slot}`}>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone="neutral">
                          {VERIFICATION_SLOT_LABELS[row.slot]}
                        </StatusBadge>
                        <span className="font-mono text-xs text-ink-500 dark:text-ink-400">
                          {row.uploadId}
                        </span>
                        <span className="text-xs text-ink-500 dark:text-ink-400">
                          {formatVerificationDate(row.createdAt)}
                        </span>
                      </div>
                      {row.flags.length > 0 ? (
                        <ul className="mt-2 space-y-1">
                          {row.flags.map((flag) => (
                            <li
                              key={`${flag.slot}-${flag.createdAt}`}
                              className="text-xs text-brand-600 dark:text-brand-300"
                            >
                              {t('verification.advisoryFlag', {
                                severity: flag.severity.toLowerCase(),
                                slot: VERIFICATION_SLOT_LABELS[flag.slot],
                                date: formatVerificationDate(flag.createdAt),
                              })}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
