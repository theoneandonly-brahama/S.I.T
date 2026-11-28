import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError, verifyEmail } from '../api/client.ts';
import Alert from '../components/ui/Alert.tsx';
import { StarIcon } from '../components/ui/Icons.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

type ConfirmState = 'pending' | 'success' | 'error';

export default function ConfirmEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<ConfirmState>('pending');
  const [messages, setMessages] = useState<string[]>([]);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) {
      setState('error');
      setMessages([t('auth.missingToken')]);
      return;
    }
    verifyEmail(token)
      .then((response) => {
        if (response.verified) {
          setState('success');
          return;
        }
        setState('error');
        setMessages([t('auth.notConfirmed')]);
      })
      .catch((error: unknown) => {
        setState('error');
        setMessages(
          error instanceof ApiError ? error.messages : [t('auth.networkError')]
        );
      });
  }, [token, t]);

  const title =
    state === 'success'
      ? t('auth.emailConfirmed')
      : state === 'error'
        ? t('auth.confirmationFailed')
        : t('auth.confirmingEmail');
  const description =
    state === 'success'
      ? t('auth.confirmSuccessDesc')
      : state === 'error'
        ? t('auth.confirmFailedDesc')
        : t('auth.confirmPendingDesc');

  return (
    <section className="mx-auto flex max-w-6xl justify-center px-4 py-14 sm:px-6 md:py-20">
      <div className="w-full max-w-md">
        <div className="card p-6 sm:p-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
              <StarIcon className="h-3.5 w-3.5" />
              {t('app.tagline')}
            </span>
            <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
              {title}
            </h1>
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
              {description}
            </p>
          </div>
          <div className="mt-6">
            <Alert
              messages={messages}
              tone={state === 'success' ? 'success' : 'error'}
            />
          </div>
          {state === 'pending' && (
            <p
              className="mt-6 text-center text-sm text-ink-500 dark:text-ink-300"
              role="status"
            >
              {t('auth.verifying')}
            </p>
          )}
          {state !== 'pending' && (
            <div className="mt-6 space-y-3">
              <Link
                to="/login"
                className={buttonClass('primary', 'md', 'w-full')}
              >
                {state === 'success'
                  ? t('auth.signIn')
                  : t('auth.backToSignIn')}
              </Link>
              {state === 'error' && (
                <Link
                  to="/register"
                  className={buttonClass('secondary', 'md', 'w-full')}
                >
                  {t('auth.createAccount')}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
