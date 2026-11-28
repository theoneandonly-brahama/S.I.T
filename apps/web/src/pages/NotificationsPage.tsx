import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VerificationNotificationResponse } from '@sit/contract';
import {
  getMyVerificationNotifications,
  markAllVerificationNotificationsRead,
  markVerificationNotificationRead,
} from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import VerificationNotificationList from '../components/verification/VerificationNotificationList.tsx';
import { useRequireSession } from '../hooks/useRequireSession.ts';
import { verificationErrorMessages } from '../lib/verification.ts';

export default function NotificationsPage() {
  const { t } = useTranslation();
  const session = useRequireSession();
  const [notifications, setNotifications] = useState<
    VerificationNotificationResponse[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    getMyVerificationNotifications(session.tokens.accessToken)
      .then((rows) => {
        if (active) setNotifications(rows);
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
  }, [session?.tokens.accessToken]);

  async function onMarkRead(id: string) {
    if (!session) return;
    const updated = await markVerificationNotificationRead(
      session.tokens.accessToken,
      id
    );
    setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
  }
  async function onMarkAllRead() {
    if (!session) return;
    await markAllVerificationNotificationsRead(session.tokens.accessToken);
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.readAt ? n : { ...n, readAt: now }))
    );
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
          {t('verification.eyebrow')}
        </p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">
          {t('verificationPage.notifications')}
        </h1>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
          {t('notifications.latestNote')}
        </p>
      </header>
      <Alert messages={errors} />
      {loading ? (
        <p
          role="status"
          className="card p-6 text-sm text-ink-600 dark:text-ink-300"
        >
          {t('verificationPage.loadingNotifications')}
        </p>
      ) : (
        <VerificationNotificationList
          notifications={notifications}
          canOpenStatus={session?.account.role === 'STUDENT'}
          onMarkRead={onMarkRead}
          onMarkAllRead={onMarkAllRead}
        />
      )}
    </section>
  );
}
