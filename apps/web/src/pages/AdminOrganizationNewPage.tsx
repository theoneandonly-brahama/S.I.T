import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ApiError, createOrganization } from '../api/client.ts';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import Button from '../components/ui/Button.tsx';
import Field from '../components/ui/Field.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';

const PLATFORM_ROLES = new Set(['SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);
type Locale = 'fr' | 'en' | 'ar';
type OrgTranslationForm = { locale: Locale; name: string; description: string };

export default function AdminOrganizationNewPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    contactEmail: '',
    websiteUrl: '',
    location: '',
    accreditations: '',
    defaultLocale: 'fr' as Locale,
    translations: [
      { locale: 'fr' as Locale, name: '', description: '' },
    ] as OrgTranslationForm[],
  });

  useEffect(() => {
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    if (!PLATFORM_ROLES.has(session.account.role)) navigate('/');
  }, [navigate]);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }
  function updateTranslation(
    locale: Locale,
    patch: Partial<{ name: string; description: string }>
  ) {
    setForm((f) => ({
      ...f,
      translations: f.translations.map((tr) =>
        tr.locale === locale ? { ...tr, ...patch } : tr
      ),
    }));
  }
  function toggleLocale(locale: Locale) {
    setForm((f) => {
      const exists = f.translations.some((tr) => tr.locale === locale);
      if (exists) {
        const next = f.translations.filter((tr) => tr.locale !== locale);
        return { ...f, translations: next.length ? next : f.translations };
      }
      return {
        ...f,
        translations: [
          ...f.translations,
          { locale, name: '', description: '' },
        ],
      };
    });
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    setBusy(true);
    setMessages([]);
    try {
      const created = await createOrganization(session.tokens.accessToken, {
        name: form.name,
        slug: form.slug || undefined,
        description: form.description || null,
        contactEmail: form.contactEmail || null,
        websiteUrl: form.websiteUrl || null,
        location: form.location || null,
        accreditations: form.accreditations
          ? form.accreditations
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        defaultLocale: form.defaultLocale,
        translations: form.translations.map((tr) => ({
          locale: tr.locale,
          name: tr.name,
          description: tr.description || null,
        })),
      });
      navigate(`/admin/organizations/${created.slug}/manage`);
    } catch (error) {
      setMessages(
        error instanceof ApiError ? error.messages : [t('auth.networkError')]
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        to="/admin/organizations"
        className="text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300"
      >
        ← {t('admin.backToOrgs')}
      </Link>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
        {t('admin.createOrgTitle')}
      </h1>
      <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
        {t('admin.createOrgDesc')}
      </p>
      <form
        className="card mt-6 space-y-4 p-6"
        onSubmit={onSubmit}
        aria-busy={busy}
      >
        <Alert messages={messages} />
        <Field
          label={t('admin.name')}
          name="name"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          required
        />
        <Field
          label={t('admin.slugOptional')}
          name="slug"
          value={form.slug}
          onChange={(e) => set('slug', e.target.value)}
          hint={t('admin.slugHint')}
        />
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
            {t('admin.description')}
          </span>
          <textarea
            className="form-input min-h-28"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
          />
        </label>
        <Field
          label={t('admin.contactEmail')}
          name="contactEmail"
          type="email"
          value={form.contactEmail}
          onChange={(e) => set('contactEmail', e.target.value)}
        />
        <Field
          label={t('admin.websiteUrl')}
          name="websiteUrl"
          value={form.websiteUrl}
          onChange={(e) => set('websiteUrl', e.target.value)}
          placeholder="https://..."
        />
        <Field
          label={t('admin.location')}
          name="location"
          value={form.location}
          onChange={(e) => set('location', e.target.value)}
        />
        <Field
          label={t('admin.accreditations')}
          name="accreditations"
          value={form.accreditations}
          onChange={(e) => set('accreditations', e.target.value)}
          hint={t('admin.accreditationsHint')}
        />
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
            {t('admin.defaultLocale')}
          </span>
          <select
            className="form-input"
            value={form.defaultLocale}
            onChange={(e) => set('defaultLocale', e.target.value as Locale)}
          >
            {(['fr', 'en', 'ar'] as const).map((l) => (
              <option key={l} value={l}>
                {l.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <div>
          <p className="text-sm font-medium text-ink-700 dark:text-ink-200">
            {t('admin.translations')}
          </p>
          <div className="mt-2 flex gap-3">
            {(['fr', 'en', 'ar'] as const).map((l) => (
              <label key={l} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.translations.some((tr) => tr.locale === l)}
                  onChange={() => toggleLocale(l)}
                />
                {l.toUpperCase()}
              </label>
            ))}
          </div>
          <div className="mt-3 space-y-3">
            {form.translations.map((tr) => (
              <div
                key={tr.locale}
                className="rounded-lg border border-ink-200/70 p-3 dark:border-white/10"
              >
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
                  {tr.locale.toUpperCase()}
                </p>
                <div className="mt-2 grid gap-3">
                  <Field
                    label={`${t('admin.name')} (${tr.locale.toUpperCase()})`}
                    name={`org-${tr.locale}-name`}
                    value={tr.name}
                    onChange={(e) =>
                      updateTranslation(tr.locale, { name: e.target.value })
                    }
                    required
                  />
                  <label className="block text-sm">
                    <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
                      {t('admin.description')} ({tr.locale.toUpperCase()})
                    </span>
                    <textarea
                      className="form-input min-h-20"
                      value={tr.description}
                      onChange={(e) =>
                        updateTranslation(tr.locale, {
                          description: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Link
            to="/admin/organizations"
            className={buttonClass('secondary', 'md')}
          >
            {t('common.cancel')}
          </Link>
          <Button type="submit" disabled={busy}>
            {busy ? t('common.creating') : t('common.create')}
          </Button>
        </div>
      </form>
    </section>
  );
}
