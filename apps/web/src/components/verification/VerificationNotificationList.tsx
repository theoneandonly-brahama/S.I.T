import type { VerificationNotificationResponse } from '@sit/contract';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { formatVerificationDate } from '../../lib/verification.ts';
import { buttonClass } from '../ui/buttonClass.ts';
import StatusBadge from '../ui/StatusBadge.tsx';

interface VerificationNotificationListProps {
  notifications: readonly VerificationNotificationResponse[];
  canOpenStatus: boolean;
  onMarkRead?: (id: string) => void | Promise<void>;
  onMarkAllRead?: () => void | Promise<void>;
}

/** Stored outcome rows; read state is persisted by the server. */
export default function VerificationNotificationList({
  notifications,
  canOpenStatus,
  onMarkRead,
  onMarkAllRead,
}: VerificationNotificationListProps) {
  const { t } = useTranslation();
  if (notifications.length === 0) {
    return (
      <p className="card p-6 text-sm text-ink-500 dark:text-ink-400">
        No verification notifications yet.
      </p>
    );
  }

  const unread = notifications.filter((n) => !n.readAt).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-500 dark:text-ink-400">
          These stored messages are the source of truth. Read state is owned by
          the server.
        </p>
        {onMarkAllRead && unread > 0 && (
          <button
            type="button"
            className={buttonClass('secondary', 'sm')}
            onClick={() => void onMarkAllRead()}
          >
            {t('notifications.markAllRead')}
          </button>
        )}
      </div>
      <ul className="space-y-3">
        {notifications.map((notification) => (
          <li key={notification.id} className="card p-5">
            <details>
              <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={
                        notification.type === 'APPROVED' ? 'success' : 'danger'
                      }
                    >
                      {notification.type}
                    </StatusBadge>
                    <StatusBadge
                      tone={notification.readAt ? 'neutral' : 'brand'}
                    >
                      {notification.readAt ? 'Read' : 'Unread'}
                    </StatusBadge>
                  </div>
                  <h2 className="mt-2 text-base font-semibold">
                    {notification.title}
                  </h2>
                  <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                    {formatVerificationDate(notification.createdAt)}
                  </p>
                </div>
                <span aria-hidden="true" className="text-ink-400">
                  ▾
                </span>
              </summary>
              <div className="mt-4 space-y-3">
                <p className="whitespace-pre-wrap text-sm text-ink-700 dark:text-ink-200">
                  {notification.body}
                </p>
                <p className="break-all font-mono text-xs text-ink-500 dark:text-ink-400">
                  {notification.correlationId}
                </p>
                <div className="flex gap-2">
                  {!notification.readAt && onMarkRead && (
                    <button
                      type="button"
                      className={buttonClass('secondary', 'sm')}
                      onClick={() => void onMarkRead(notification.id)}
                    >
                      {t('notifications.markRead')}
                    </button>
                  )}
                  {canOpenStatus ? (
                    <Link
                      className={buttonClass('ghost', 'sm', 'underline')}
                      to="/verification/status"
                    >
                      View verification status
                    </Link>
                  ) : null}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
