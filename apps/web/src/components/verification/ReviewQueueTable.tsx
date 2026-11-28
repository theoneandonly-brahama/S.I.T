import type { VerificationReviewQueueItem } from '@sit/contract';
import { useTranslation } from 'react-i18next';
import {
  formatVerificationDate,
  VERIFICATION_SLOT_LABELS,
  VERIFICATION_STATE_TONES,
} from '../../lib/verification.ts';
import Button from '../ui/Button.tsx';
import StatusBadge from '../ui/StatusBadge.tsx';
import SurfaceTable from '../ui/SurfaceTable.tsx';

interface ReviewQueueTableProps {
  items: readonly VerificationReviewQueueItem[];
  currentAccountId: string;
  onReview: (id: string) => void;
}

function flagCount(item: VerificationReviewQueueItem): number {
  return item.evidence.reduce((total, row) => total + row.flags.length, 0);
}

export default function ReviewQueueTable({
  items,
  currentAccountId,
  onReview,
}: ReviewQueueTableProps) {
  const { t } = useTranslation();
  if (items.length === 0) {
    return (
      <p className="card p-6 text-sm text-ink-500 dark:text-ink-400">
        {t('verification.queueEmpty')}
      </p>
    );
  }

  return (
    <>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        {t('verification.queueOrdered')}
      </p>

      <SurfaceTable caption={t('verification.queueCaption')}>
        <thead>
          <tr className="border-b border-ink-200 text-xs uppercase tracking-wide text-ink-500 dark:border-white/10 dark:text-ink-400">
            <th scope="col" className="px-4 py-3 font-semibold">
              {t('verification.submitted')}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {t('verification.student')}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {t('verification.state')}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {t('verification.attempt')}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              {t('verification.flags')}
            </th>
            <th scope="col" className="px-4 py-3 font-semibold">
              <span className="sr-only">{t('common.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const self = item.studentId === currentAccountId;
            return (
              <tr
                key={item.id}
                className="border-b border-ink-100 last:border-0 dark:border-white/5"
              >
                <td className="px-4 py-3 text-xs">
                  {formatVerificationDate(item.createdAt)}
                </td>
                <td className="px-4 py-3 font-mono text-xs">
                  {item.studentId}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge tone={VERIFICATION_STATE_TONES[item.state]}>
                    {item.stateLabel}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3">{item.attemptCount} / 3</td>
                <td className="px-4 py-3">
                  {flagCount(item) > 0 ? (
                    <StatusBadge tone="danger">
                      {t('verification.advisoryCount', {
                        count: flagCount(item),
                      })}
                    </StatusBadge>
                  ) : (
                    <span className="text-ink-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Button
                    type="button"
                    size="sm"
                    disabled={self}
                    onClick={() => onReview(item.id)}
                    aria-label={
                      self
                        ? t('verification.reviewNotAllowed', { id: item.id })
                        : t('verification.reviewRequest', { id: item.id })
                    }
                  >
                    {self
                      ? t('verification.selfReviewBlocked')
                      : t('verification.review')}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </SurfaceTable>

      <ul className="space-y-3 sm:hidden">
        {items.map((item) => {
          const self = item.studentId === currentAccountId;
          return (
            <li key={item.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={VERIFICATION_STATE_TONES[item.state]}>
                  {item.stateLabel}
                </StatusBadge>
                {flagCount(item) > 0 ? (
                  <StatusBadge tone="danger">
                    {t('verification.advisoryCount', {
                      count: flagCount(item),
                    })}
                  </StatusBadge>
                ) : null}
              </div>
              <p className="mt-3 font-mono text-xs text-ink-500 dark:text-ink-400">
                {item.studentId}
              </p>
              <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                {formatVerificationDate(item.createdAt)} ·{' '}
                {t('verification.attempt').toLowerCase()} {item.attemptCount} /
                3
              </p>
              <div className="mt-4">
                <Button
                  type="button"
                  size="sm"
                  block
                  disabled={self}
                  onClick={() => onReview(item.id)}
                >
                  {self
                    ? t('verification.selfReviewBlocked')
                    : t('verification.review')}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function ReviewerEvidenceFlags({
  item,
}: {
  item: VerificationReviewQueueItem;
}) {
  const { t } = useTranslation();
  const flags = item.evidence.flatMap((row) =>
    row.flags.map((flag) => ({ ...flag, row }))
  );
  if (flags.length === 0) {
    return (
      <p className="text-sm text-ink-500 dark:text-ink-400">
        {t('verification.noAdvisoryFlags')}
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {flags.map((flag) => (
        <li
          key={`${flag.row.attemptNumber}-${flag.slot}-${flag.createdAt}`}
          className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200"
        >
          <span className="font-semibold">
            {t('verification.slotAttempt', {
              slot: VERIFICATION_SLOT_LABELS[flag.slot],
              attempt: flag.row.attemptNumber,
            })}
          </span>
          <span className="mt-1 block break-all">
            {t('verification.matchedUploadId', { id: flag.matchedUploadId })}
          </span>
        </li>
      ))}
    </ul>
  );
}
