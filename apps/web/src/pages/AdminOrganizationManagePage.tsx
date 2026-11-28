import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { OrganizationResponse } from '@sit/contract';
import {
  ApiError,
  archiveOrganization,
  getOrganizationBySlug,
  publishOrganization,
  updateOrganization,
} from '../api/client.ts';
import { loadSession } from '../auth/session.ts';
import Alert, { type AlertTone } from '../components/ui/Alert.tsx';
import Button from '../components/ui/Button.tsx';
import Field from '../components/ui/Field.tsx';
import { buttonClass } from '../components/ui/buttonClass.ts';
import OrganizationInvitationsPanel from '../components/admin/OrganizationInvitationsPanel.tsx';
import OrganizationLogoPanel from '../components/admin/OrganizationLogoPanel.tsx';
import OrganizationMembershipsPanel from '../components/admin/OrganizationMembershipsPanel.tsx';
import OrganizationProgramsPanel from '../components/admin/OrganizationProgramsPanel.tsx';

const PLATFORM_ROLES = new Set(['SUPER_ADMINISTRATOR', 'PLATFORM_STAFF']);

function err(error: unknown): string {
  if (error instanceof ApiError) return error.messages.join(' ');
  if (error instanceof Error) return error.message;
  return 'Unexpected error.';
}

export default function AdminOrganizationManagePage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [org, setOrg] = useState<OrganizationResponse | null>(null);
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [tone, setTone] = useState<AlertTone>('error');
  type Locale = 'fr' | 'en' | 'ar';
  type OrgTranslationForm = {
    locale: Locale;
    name: string;
    description: string;
  };
  const [form, setForm] = useState({
    name: '',
    slug: '',
    description: '',
    contactEmail: '',
    websiteUrl: '',
    location: '',
    accreditations: '',
    defaultLocale: 'fr' as Locale,
    translations: [] as OrgTranslationForm[],
  });

  const load = useCallback(async () => {
    const session = loadSession();
    if (!session) {
      navigate('/login');
      return;
    }
    if (!PLATFORM_ROLES.has(session.account.role)) {
      navigate('/');
      return;
    }
    setToken(session.tokens.accessToken);
    setLoading(true);
    try {
      const data = await getOrganizationBySlug(
        session.tokens.accessToken,
        slug
      );
      setOrg(data);
      setForm({
        name: data.name,
        slug: data.slug,
        description: data.description ?? '',
        contactEmail: data.contactEmail ?? '',
        websiteUrl: data.websiteUrl ?? '',
        location: data.location ?? '',
        accreditations: data.accreditations.join(', '),
        defaultLocale: data.defaultLocale,
        translations: data.translations.map((tr) => ({
          locale: tr.locale,
          name: tr.name,
          description: tr.description ?? '',
        })),
      });
    } catch (error) {
      setTone('error');
      setMessages([err(error)]);
    } finally {
      setLoading(false);
    }
  }, [navigate, slug]);

  useEffect(() => {
    void load();
  }, [load]);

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

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const session = loadSession();
    if (!session || !org) return;
    setBusy(true);
    setMessages([]);
    try {
      const updated = await updateOrganization(
        session.tokens.accessToken,
        org.id,
        {
          name: form.name,
          slug: form.slug,
          description: form.description || null,
          contactEmail: form.contactEmail || null,
          websiteUrl: form.websiteUrl || null,
          location: form.location || null,
          accreditations: form.accreditations
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          defaultLocale: form.defaultLocale,
          translations: form.translations.map((tr) => ({
            locale: tr.locale,
            name: tr.name,
            description: tr.description || null,
          })),
        }
      );
      setOrg(updated);
      setForm((f) => ({
        ...f,
        name: updated.name,
        slug: updated.slug,
        description: updated.description ?? '',
        contactEmail: updated.contactEmail ?? '',
        websiteUrl: updated.websiteUrl ?? '',
        location: updated.location ?? '',
        accreditations: updated.accreditations.join(', '),
        defaultLocale: updated.defaultLocale,
        translations: updated.translations.map((tr) => ({
          locale: tr.locale,
          name: tr.name,
          description: tr.description ?? '',
        })),
      }));
      setTone('success');
      setMessages([t('admin.orgUpdated')]);
      if (updated.slug !== slug)
        navigate(`/admin/organizations/${updated.slug}/manage`, {
          replace: true,
        });
    } catch (error) {
      setTone('error');
      setMessages([err(error)]);
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action: 'publish' | 'archive') {
    const session = loadSession();
    if (!session || !org) return;
    setBusy(true);
    setMessages([]);
    try {
      const updated =
        action === 'publish'
          ? await publishOrganization(session.tokens.accessToken, org.id)
          : await archiveOrganization(session.tokens.accessToken, org.id);
      setOrg(updated);
      setTone('success');
      setMessages([
        action === 'publish' ? t('admin.orgPublished') : t('admin.orgArchived'),
      ]);
    } catch (error) {
      setTone('error');
      setMessages([err(error)]);
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <p className="text-sm text-ink-500 dark:text-ink-300">
          {t('admin.loadingOrg')}
        </p>
      </section>
    );

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to="/admin/organizations"
            className="text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-300"
          >
            ← {t('admin.backToOrgs')}
          </Link>
          <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white">
            {t('admin.manageOrg')}
          </h1>
          {org && (
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-300">
              {t('admin.statusLabel')}{' '}
              <span className="font-medium text-ink-900 dark:text-white">
                {org.status}
              </span>
            </p>
          )}
        </div>
        {org?.status === 'PUBLISHED' && (
          <Link
            to={`/organizations/${org.slug}`}
            className={buttonClass('secondary', 'sm')}
          >
            {t('admin.viewPublicPage')}
          </Link>
        )}
      </div>

      <div className="mt-6">
        <Alert messages={messages} tone={tone} />
      </div>

      {org && (
        <>
          <form
            className="card mt-4 space-y-4 p-6"
            onSubmit={onSave}
            aria-busy={busy}
          >
            <Field
              label={t('admin.name')}
              name="name"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              required
            />
            <Field
              label={t('admin.slug')}
              name="slug"
              value={form.slug}
              onChange={(e) => set('slug', e.target.value)}
              required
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

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button type="submit" disabled={busy}>
                {busy ? t('common.saving') : t('common.saveChanges')}
              </Button>
            </div>
          </form>

          <div className="card mt-6 p-6">
            <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
              {t('admin.publication')}
            </h2>
            <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
              {t('admin.publicationDesc')}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy || org.status === 'PUBLISHED'}
                onClick={() => void runAction('publish')}
              >
                {t('admin.publish')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy || org.status === 'ARCHIVED'}
                onClick={() => void runAction('archive')}
              >
                {t('admin.archive')}
              </Button>
            </div>
          </div>

          <OrganizationLogoPanel
            token={token}
            organizationId={org.id}
            logoUploadId={org.logoUploadId}
            onUpdated={load}
          />
          <OrganizationMembershipsPanel token={token} organizationId={org.id} />
          <OrganizationInvitationsPanel token={token} organizationId={org.id} />
          <OrganizationProgramsPanel token={token} organizationId={org.id} />
        </>
      )}
    </section>
  );
}
