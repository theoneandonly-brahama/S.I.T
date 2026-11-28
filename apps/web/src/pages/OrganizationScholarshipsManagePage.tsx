import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  archiveOrganizationScholarship,
  createOrganizationScholarship,
  getOrganizationBySlug,
  listOrganizationScholarships,
  publishOrganizationScholarship,
  updateOrganizationScholarship,
} from '../api/client.ts';
import type { ScholarshipResponse } from '@sit/contract';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import {
  ScholarshipTranslationsEditor,
  fromScholarshipTranslations,
  toScholarshipTranslations,
  type ScholarshipTranslationForm,
} from '../components/management/ScholarshipTranslationsEditor.tsx';

type Locale = 'fr' | 'en' | 'ar';
const empty = {
  title: '',
  slug: '',
  description: '',
  eligibilityCriteria: '',
  amount: '',
  coverage: '',
  currency: '',
  openingDate: '',
  closingDate: '',
  isExternal: false,
  externalUrl: '',
  defaultLocale: 'fr' as Locale,
};
export default function OrganizationScholarshipsManagePage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const session = loadSession();
  const token = session?.tokens.accessToken || '';
  const [orgId, setOrgId] = useState('');
  const [items, setItems] = useState<ScholarshipResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ ...empty });
  const [translations, setTranslations] = useState<
    ScholarshipTranslationForm[]
  >([
    {
      locale: 'fr',
      title: '',
      description: '',
      eligibilityCriteria: '',
      amount: '',
      coverage: '',
    },
  ]);
  const [editing, setEditing] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const load = useCallback(async () => {
    if (!token || !slug) return;
    const org = await getOrganizationBySlug(token, slug);
    setOrgId(org.id);
    const r = await listOrganizationScholarships(token, org.id, {
      limit: 100,
      offset: 0,
    });
    setItems(r.data);
  }, [token, slug]);
  useEffect(() => {
    void load().catch((e) =>
      setError(e instanceof ApiError ? e.messages.join(' ') : t('common.error'))
    );
  }, [load, t]);
  if (!session)
    return (
      <section className="mx-auto max-w-6xl px-4 py-10">
        <Alert messages={['Authentication required.']} />
      </section>
    );
  const filtered = items.filter((i) =>
    statusFilter === 'ALL' ? true : i.status === statusFilter
  );
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!orgId) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        ...form,
        amount: form.amount || null,
        coverage: form.coverage || null,
        currency: form.currency || null,
        openingDate: form.openingDate || null,
        closingDate: form.closingDate || null,
        externalUrl: form.externalUrl || null,
        organizationId: orgId,
        translations: toScholarshipTranslations(translations),
      };
      if (editing)
        await updateOrganizationScholarship(token, orgId, editing, payload);
      else await createOrganizationScholarship(token, orgId, payload);
      setForm({ ...empty });
      setTranslations([
        {
          locale: 'fr',
          title: '',
          description: '',
          eligibilityCriteria: '',
          amount: '',
          coverage: '',
        },
      ]);
      setEditing(null);
      await load();
    } catch (e: unknown) {
      setError(
        e instanceof ApiError ? e.messages.join(' ') : t('common.error')
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="font-display text-3xl font-semibold">
        {t('manage.scholarships')}
      </h1>
      <p className="mt-1 text-sm text-ink-500">{slug}</p>
      {error && (
        <div className="mt-4">
          <Alert messages={[error]} />
        </div>
      )}
      <form
        onSubmit={submit}
        className="mt-6 card p-4 grid gap-3 sm:grid-cols-2"
      >
        <input
          className="form-input"
          placeholder={t('manage.title')}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />
        <input
          className="form-input"
          placeholder={t('manage.slug')}
          value={form.slug}
          onChange={(e) => setForm({ ...form, slug: e.target.value })}
          required
        />
        <textarea
          className="form-input sm:col-span-2"
          placeholder={t('manage.description')}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          required
        />
        <textarea
          className="form-input sm:col-span-2"
          placeholder={t('manage.eligibility')}
          value={form.eligibilityCriteria}
          onChange={(e) =>
            setForm({ ...form, eligibilityCriteria: e.target.value })
          }
          required
        />
        <input
          className="form-input"
          placeholder={t('manage.amount')}
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
        />
        <input
          className="form-input"
          placeholder={t('manage.currency')}
          value={form.currency}
          onChange={(e) => setForm({ ...form, currency: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isExternal}
            onChange={(e) => setForm({ ...form, isExternal: e.target.checked })}
          />{' '}
          {t('manage.isExternal')}
        </label>
        <input
          className="form-input"
          placeholder={t('manage.externalUrl')}
          value={form.externalUrl}
          onChange={(e) => setForm({ ...form, externalUrl: e.target.value })}
        />
        <label className="text-sm">
          {t('manage.defaultLocale')}{' '}
          <select
            className="form-input mt-1"
            value={form.defaultLocale}
            onChange={(e) =>
              setForm({ ...form, defaultLocale: e.target.value as Locale })
            }
          >
            <option value="fr">FR</option>
            <option value="en">EN</option>
            <option value="ar">AR</option>
          </select>
        </label>
        <ScholarshipTranslationsEditor
          value={translations}
          onChange={setTranslations}
          defaultLocale={form.defaultLocale}
        />
        <div className="sm:col-span-2 flex gap-2">
          <button
            disabled={busy}
            className="btn btn-primary btn-md"
            type="submit"
          >
            {editing ? t('common.save') : t('common.create')}
          </button>
          {editing && (
            <button
              type="button"
              className="btn btn-secondary btn-md"
              onClick={() => {
                setEditing(null);
                setForm({ ...empty });
                setTranslations([
                  {
                    locale: 'fr',
                    title: '',
                    description: '',
                    eligibilityCriteria: '',
                    amount: '',
                    coverage: '',
                  },
                ]);
              }}
            >
              {t('common.cancel')}
            </button>
          )}
        </div>
      </form>
      <div className="mt-6 flex gap-2 items-center">
        <label className="text-sm">{t('common.status')}</label>
        <select
          className="form-input max-w-[200px]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">{t('common.all')}</option>
          <option value="DRAFT">DRAFT</option>
          <option value="PUBLISHED">PUBLISHED</option>
          <option value="ARCHIVED">ARCHIVED</option>
        </select>
      </div>
      <div className="mt-4 space-y-3">
        {filtered.map((s) => (
          <div
            key={s.id}
            className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium">{s.title}</p>
              <p className="text-xs text-ink-500">
                {s.slug} · {s.status} ·{' '}
                {s.isExternal ? t('common.external') : t('common.internal')}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditing(s.id);
                  setForm({
                    title: s.title,
                    slug: s.slug,
                    description: s.description,
                    eligibilityCriteria: s.eligibilityCriteria,
                    amount: s.amount || '',
                    coverage: s.coverage || '',
                    currency: s.currency || '',
                    openingDate: s.openingDate?.slice(0, 10) || '',
                    closingDate: s.closingDate?.slice(0, 10) || '',
                    isExternal: s.isExternal,
                    externalUrl: s.externalUrl || '',
                    defaultLocale: s.defaultLocale as Locale,
                  });
                  setTranslations(
                    fromScholarshipTranslations(
                      s.translations as unknown as Parameters<
                        typeof fromScholarshipTranslations
                      >[0],
                      {
                        locale: s.defaultLocale as Locale,
                        title: s.title,
                        description: s.description,
                        eligibilityCriteria: s.eligibilityCriteria,
                        amount: s.amount || '',
                        coverage: s.coverage || '',
                      }
                    )
                  );
                }}
              >
                {t('common.edit')}
              </button>
              {s.status !== 'PUBLISHED' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await publishOrganizationScholarship(token, orgId, s.id);
                    await load();
                  }}
                >
                  {t('common.publish')}
                </button>
              )}
              {s.status !== 'ARCHIVED' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await archiveOrganizationScholarship(token, orgId, s.id);
                    await load();
                  }}
                >
                  {t('common.archive')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
