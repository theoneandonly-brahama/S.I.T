import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  VERIFICATION_REJECTION_CATEGORIES,
  VERIFICATION_REJECTION_CATEGORY_LABELS,
  type VerificationRejectionCategory,
  type VerificationReviewQueueItem,
} from '@sit/contract';
import { decideVerification } from '../../api/client.ts';
import { useRequireSession } from '../../hooks/useRequireSession.ts';
import type { PreviewDocument } from '../../lib/documents.ts';
import {
  formatVerificationDate,
  verificationErrorMessages,
  VERIFICATION_SLOT_LABELS,
  VERIFICATION_STATE_TONES,
} from '../../lib/verification.ts';
import DocumentPreviewDialog from '../profile/DocumentPreviewDialog.tsx';
import Alert from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';
import ConfirmDialog from '../ui/ConfirmDialog.tsx';
import Select from '../ui/Select.tsx';
import StatusBadge from '../ui/StatusBadge.tsx';
import Textarea from '../ui/Textarea.tsx';
import { ReviewerEvidenceFlags } from './ReviewQueueTable.tsx';

interface ReviewDecisionPanelProps {
  item: VerificationReviewQueueItem;
  onDecided: () => void;
}

const REASON_MAX = 1000;

const CATEGORY_OPTIONS = VERIFICATION_REJECTION_CATEGORIES.map((value) => ({
  value,
  label: VERIFICATION_REJECTION_CATEGORY_LABELS[value],
}));

/** Reviewer-only decision surface. Approval never carries a reason. */
export default function ReviewDecisionPanel({
  item,
  onDecided,
}: ReviewDecisionPanelProps) {
  const { t } = useTranslation();
  const session = useRequireSession();
  const [decision, setDecision] = useState<'approved' | 'rejected' | ''>('');
  const [category, setCategory] = useState<VerificationRejectionCategory | ''>(
    ''
  );
  const [detail, setDetail] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [preview, setPreview] = useState<PreviewDocument | null>(null);
  const [busy, setBusy] = useState(false);

  function openConfirmation() {
    const invalid: string[] = [];
    if (!decision) {
      invalid.push(t('verification.chooseDecision'));
    }
    if (decision === 'rejected') {
      if (!category) {
        invalid.push(t('verification.chooseCategory'));
      }
      if (!detail.trim()) {
        invalid.push(t('verification.enterDetail'));
      } else if (detail.trim().length > REASON_MAX) {
        invalid.push(t('verification.maxChars', { n: REASON_MAX }));
      }
    }
    setErrors(invalid);
    if (invalid.length === 0) {
      setConfirmOpen(true);
    }
  }

  async function submitDecision() {
    if (!session || !decision) {
      return;
    }
    setBusy(true);
    setErrors([]);
    try {
      await decideVerification(session.tokens.accessToken, item.id, {
        decision,
        ...(decision === 'rejected' && category
          ? { reason: { category, detail: detail.trim() } }
          : {}),
      });
      setConfirmOpen(false);
      onDecided();
    } catch (error) {
      setErrors(verificationErrorMessages(error));
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section
        className="card p-5 sm:p-6"
        aria-labelledby="review-request-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 id="review-request-title" className="text-xl font-semibold">
              Review request
            </h2>
            <p className="mt-1 font-mono text-xs text-ink-500 dark:text-ink-400">
              {item.id}
            </p>
          </div>
          <StatusBadge tone={VERIFICATION_STATE_TONES[item.state]}>
            {item.stateLabel}
          </StatusBadge>
        </div>
        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              Attempt
            </dt>
            <dd className="mt-1 text-sm font-medium">
              {item.attemptCount} / 3
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              Correlation id
            </dt>
            <dd className="mt-1 break-all font-mono text-xs">
              {item.correlationId}
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="card p-5 sm:p-6"
        aria-labelledby="review-evidence-title"
      >
        <h2 id="review-evidence-title" className="text-xl font-semibold">
          Evidence snapshots
        </h2>
        <div className="mt-5 space-y-4">
          {item.evidence.map((row) => (
            <div
              key={`${row.attemptNumber}-${row.slot}`}
              className="rounded-xl border border-ink-200 p-4 dark:border-white/10"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="neutral">
                    {t('verification.attemptN', { n: row.attemptNumber })}
                  </StatusBadge>
                  <StatusBadge tone="neutral">
                    {VERIFICATION_SLOT_LABELS[row.slot]}
                  </StatusBadge>
                  <span className="break-all font-mono text-xs text-ink-500 dark:text-ink-400">
                    {row.uploadId}
                  </span>
                  <span className="text-xs text-ink-500 dark:text-ink-400">
                    {formatVerificationDate(row.createdAt)}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setPreview({
                      id: row.uploadId,
                      originalName: row.originalName,
                      mimeType: row.mimeType,
                      size: row.size,
                      reviewAccess: {
                        requestId: item.id,
                        uploadId: row.uploadId,
                      },
                    })
                  }
                >
                  View document
                </Button>
              </div>
              <p className="mt-2 break-all text-xs text-ink-500 dark:text-ink-400">
                {row.originalName}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="review-flags-title">
        <h2 id="review-flags-title" className="text-xl font-semibold">
          Advisory flags
        </h2>
        <p className="mt-2 text-sm text-ink-600 dark:text-ink-300">
          {t('verification.advisoryFlagsDesc')}
        </p>
        <div className="mt-4">
          <ReviewerEvidenceFlags item={item} />
        </div>
      </section>

      <section
        className="card p-5 sm:p-6"
        aria-labelledby="review-decision-title"
      >
        <h2 id="review-decision-title" className="text-xl font-semibold">
          Decision
        </h2>
        <div className="mt-5">
          <Alert messages={errors} />
        </div>
        <fieldset className="mt-5">
          <legend className="form-label">{t('verification.outcome')}</legend>
          <div className="flex flex-wrap gap-4">
            {(['approved', 'rejected'] as const).map((value) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="verification-decision"
                  value={value}
                  checked={decision === value}
                  onChange={() => setDecision(value)}
                  className="h-4 w-4 accent-brand-500"
                />
                {value === 'approved'
                  ? t('verification.approve')
                  : t('verification.reject')}
              </label>
            ))}
          </div>
        </fieldset>

        {decision === 'rejected' ? (
          <div className="mt-5 space-y-4">
            <Select
              label={t('verification.rejectionCategory')}
              name="rejection-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as VerificationRejectionCategory)
              }
              placeholder={t('verification.chooseCategoryPlaceholder')}
              options={CATEGORY_OPTIONS}
            />
            <Textarea
              label={t('verification.rejectionDetail')}
              name="rejection-detail"
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              maxLength={REASON_MAX}
              hint={t('verification.rejectionDetailHint', { n: REASON_MAX })}
            />
          </div>
        ) : null}

        {decision === 'approved' ? (
          <p className="mt-5 text-sm text-ink-600 dark:text-ink-300">
            {t('verification.approvalNote')}
          </p>
        ) : null}

        <div className="mt-6">
          <Button type="button" onClick={openConfirmation} disabled={!decision}>
            Continue to confirmation
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title={
          decision === 'approved' ? 'Confirm approval' : 'Confirm rejection'
        }
        description={
          decision === 'approved'
            ? 'The student will receive an approval notification.'
            : 'The student will receive the selected rejection reason.'
        }
        confirmLabel={
          decision === 'approved' ? 'Approve request' : 'Reject request'
        }
        busy={busy}
        onConfirm={submitDecision}
        onClose={() => setConfirmOpen(false)}
      />

      {preview ? (
        <DocumentPreviewDialog
          document={preview}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </div>
  );
}
