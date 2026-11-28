import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { RegistrationConfirmation } from '@sit/contract';
import {
  ApiError,
  register,
  resendConfirmation,
  verifyEmail,
} from '../api/client.ts';
import PageIllustration from '../components/PageIllustration.tsx';
import Alert from '../components/ui/Alert.tsx';
import Button from '../components/ui/Button.tsx';
import Field from '../components/ui/Field.tsx';
import { StarIcon } from '../components/ui/Icons.tsx';

export default function RegisterPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] =
    useState<RegistrationConfirmation | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [verified, setVerified] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMessages, setVerifyMessages] = useState<string[]>([]);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMessages, setResendMessages] = useState<string[]>([]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessages([]);
    if (password !== confirmPassword) {
      setMessages([t('auth.passwordsNoMatch')]);
      return;
    }
    setBusy(true);
    try {
      const response = await register({ email, password });
      setRegisteredEmail(response.account.email);
      setConfirmation(response.confirmation);
    } catch (error) {
      setMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmEmail() {
    const token = confirmation?.token;
    if (!token) return;
    setVerifyBusy(true);
    setVerifyMessages([]);
    try {
      await verifyEmail(token);
      setVerified(true);
    } catch (error) {
      setVerifyMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setVerifyBusy(false);
    }
  }

  async function resendEmail() {
    setResendBusy(true);
    setResendMessages([]);
    try {
      const response = await resendConfirmation({ email: registeredEmail });
      setResendMessages([response.message]);
    } catch (error) {
      setResendMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setResendBusy(false);
    }
  }

  if (confirmation) {
    return (
      <div className="relative overflow-hidden">
        <PageIllustration multiple />
        <section className="mx-auto flex max-w-6xl justify-center px-4 py-14 sm:px-6 md:py-20">
          <div className="w-full max-w-md">
            <div className="card p-6 sm:p-8">
              <div className="text-center">
                <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                  <StarIcon className="h-3.5 w-3.5" />
                  {t('app.tagline')}
                </span>
                <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
                  {verified ? t('auth.emailConfirmed') : t('auth.checkEmail')}
                </h1>
                <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
                  {verified
                    ? t('auth.accountActive')
                    : t('auth.createdAccountFor', { email: registeredEmail })}
                </p>
              </div>

              {!verified && (
                <div className="mt-6 space-y-4">
                  <Alert messages={verifyMessages} />
                  {confirmation.token ? (
                    <p className="text-sm text-ink-500 dark:text-ink-300">
                      {t('auth.confirmSentLocal')}
                    </p>
                  ) : (
                    <p className="text-sm text-ink-500 dark:text-ink-300">
                      {t('auth.confirmOpenLink')}
                    </p>
                  )}
                  <Button
                    type="button"
                    block
                    disabled={verifyBusy || !confirmation?.token}
                    onClick={confirmEmail}
                  >
                    {verifyBusy ? t('auth.confirming') : t('auth.confirmEmail')}
                  </Button>
                  <Alert messages={resendMessages} />
                  <Button
                    type="button"
                    variant="secondary"
                    block
                    disabled={resendBusy}
                    onClick={resendEmail}
                  >
                    {resendBusy ? t('auth.resending') : t('auth.resend')}
                  </Button>
                </div>
              )}

              <p className="mt-6 text-center text-sm text-ink-500 dark:text-ink-300">
                <Link
                  to="/login"
                  className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200"
                >
                  {verified ? t('auth.signIn') : t('auth.backToSignIn')}
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      <PageIllustration multiple />
      <section className="mx-auto flex max-w-6xl justify-center px-4 py-14 sm:px-6 md:py-20">
        <div className="w-full max-w-md">
          <div className="card p-6 sm:p-8">
            <div className="text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
                <StarIcon className="h-3.5 w-3.5" />
                {t('app.tagline')}
              </span>
              <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
                {t('auth.createAccountTitle')}
              </h1>
              <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
                {t('auth.createAccountSubtitle')}
              </p>
            </div>

            <form onSubmit={submit} className="mt-6 space-y-4" aria-busy={busy}>
              <Alert messages={messages} />
              <Field
                label={t('auth.email')}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
              <Field
                label={t('auth.password')}
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder={t('auth.passwordPlaceholder')}
                hint={t('auth.passwordHint')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
              />
              <Field
                label={t('auth.confirmPassword')}
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder={t('auth.repeatPassword')}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={8}
                required
              />
              <Button type="submit" block disabled={busy}>
                {busy ? t('auth.creatingAccount') : t('auth.createAccount')}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-ink-500 dark:text-ink-300">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link
                to="/login"
                className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200"
              >
                {t('auth.signIn')}
              </Link>
            </p>
          </div>
          <p className="mt-4 text-center text-xs text-ink-500 dark:text-ink-300">
            {t('auth.inactiveUntilConfirm')}
          </p>
        </div>
      </section>
    </div>
  );
}
