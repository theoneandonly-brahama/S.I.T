import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError, getMe, login } from '../api/client.ts';
import { saveSession, type StoredSession } from '../auth/session.ts';
import PageIllustration from '../components/PageIllustration.tsx';
import Alert from '../components/ui/Alert.tsx';
import Button from '../components/ui/Button.tsx';
import Field from '../components/ui/Field.tsx';
import { StarIcon } from '../components/ui/Icons.tsx';

export default function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessages([]);
    try {
      const tokens = await login({ email, password });
      const account = await getMe(tokens.accessToken);
      const stored: StoredSession = { account, tokens };
      saveSession(stored);
      navigate('/profile');
    } catch (error) {
      setMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setBusy(false);
    }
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
                {t('auth.welcomeBack')}
              </h1>
              <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
                {t('auth.signInJourney')}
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
                autoComplete="current-password"
                placeholder={t('auth.yourPassword')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <Button type="submit" block disabled={busy}>
                {busy ? t('auth.signingIn') : t('auth.signIn')}
              </Button>
            </form>

            <p className="mt-3 text-center text-xs text-ink-500 dark:text-ink-300">
              {t('auth.registeredConfirm')}
            </p>
            <p className="mt-6 text-center text-sm text-ink-500 dark:text-ink-300">
              {t('auth.newToSit')}{' '}
              <Link
                to="/register"
                className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200"
              >
                {t('auth.createAccount')}
              </Link>
            </p>
          </div>
          <p className="mt-4 text-center text-xs text-ink-500 dark:text-ink-300">
            {t('auth.sessionNote')}
          </p>
        </div>
      </section>
    </div>
  );
}
