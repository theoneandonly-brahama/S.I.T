import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError, changeEmail, changePassword } from '../api/client.ts';
import { loadSession } from '../auth/session.ts';
import PageIllustration from '../components/PageIllustration.tsx';
import Alert, { type AlertTone } from '../components/ui/Alert.tsx';
import Button from '../components/ui/Button.tsx';
import CollapsibleSection from '../components/ui/CollapsibleSection.tsx';
import Field from '../components/ui/Field.tsx';

export default function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessages, setPasswordMessages] = useState<string[]>([]);
  const [passwordTone, setPasswordTone] = useState<AlertTone>('error');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailMessages, setEmailMessages] = useState<string[]>([]);
  const [emailTone, setEmailTone] = useState<AlertTone>('error');
  const [emailBusy, setEmailBusy] = useState(false);

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    setSignedInEmail(session.account.email);
  }, [navigate]);

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordTone('error');
      setPasswordMessages([t('settings.passwordsNoMatch')]);
      return;
    }
    setPasswordBusy(true);
    setPasswordMessages([]);
    try {
      await changePassword(session.tokens.accessToken, {
        currentPassword,
        newPassword,
      });
      setPasswordTone('success');
      setPasswordMessages([t('settings.passwordChanged')]);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setPasswordTone('error');
      setPasswordMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  async function submitEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    setEmailBusy(true);
    setEmailMessages([]);
    try {
      const response = await changeEmail(session.tokens.accessToken, {
        newEmail,
      });
      setEmailTone('success');
      setEmailMessages([response.message, t('settings.emailChangedNext')]);
      setNewEmail('');
    } catch (error) {
      setEmailTone('error');
      setEmailMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setEmailBusy(false);
    }
  }

  if (!signedInEmail) {
    return (
      <div className="relative overflow-hidden">
        <PageIllustration />
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
          <div className="card p-6 sm:p-8">
            <p className="text-sm text-ink-500 dark:text-ink-300">
              {t('settings.loading')}
            </p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      <PageIllustration />
      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6 md:py-20">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-brand-300">
            {t('settings.eyebrow')}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
            {t('settings.title')}
          </h1>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
            {t('settings.signedInAs', { email: signedInEmail })}
          </p>
        </div>

        <CollapsibleSection
          title={t('settings.password')}
          description={t('settings.passwordDesc')}
        >
          <form
            onSubmit={submitPassword}
            className="space-y-4"
            aria-busy={passwordBusy}
          >
            <Alert messages={passwordMessages} tone={passwordTone} />
            <Field
              label={t('settings.currentPassword')}
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Field
              label={t('settings.newPassword')}
              name="newPassword"
              type="password"
              autoComplete="new-password"
              placeholder={t('auth.passwordPlaceholder')}
              hint={t('settings.newPasswordHint')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
            <Field
              label={t('settings.confirmNewPassword')}
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={passwordBusy}>
                {passwordBusy
                  ? t('settings.changing')
                  : t('settings.changePassword')}
              </Button>
            </div>
          </form>
        </CollapsibleSection>

        <CollapsibleSection
          title={t('settings.emailTitle')}
          description={t('settings.emailDesc')}
          className="mt-6"
        >
          <p className="text-sm text-ink-500 dark:text-ink-300">
            {t('settings.emailWarning')}
          </p>
          <form
            onSubmit={submitEmail}
            className="mt-4 space-y-4"
            aria-busy={emailBusy}
          >
            <Alert messages={emailMessages} tone={emailTone} />
            <Field
              label={t('settings.newEmail')}
              name="newEmail"
              type="email"
              autoComplete="email"
              placeholder="new@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
            />
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={emailBusy}>
                {emailBusy ? t('settings.changing') : t('settings.changeEmail')}
              </Button>
            </div>
          </form>
        </CollapsibleSection>
      </section>
    </div>
  );
}
