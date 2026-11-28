import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
  ApiError,
  archiveOrganizationAlternanceOffer,
  createOrganizationAlternanceOffer,
  getOrganizationBySlug,
  listOrganizationAlternanceOffers,
  publishOrganizationAlternanceOffer,
  updateOrganizationAlternanceOffer,
} from '../api/client.ts';
import type { AlternanceOfferResponse } from '@sit/contract';
import { loadSession } from '../auth/session.ts';
import Alert from '../components/ui/Alert.tsx';
import {
  AlternanceTranslationsEditor,
  fromAlternanceTranslations,
  toAlternanceTranslations,
  type AlternanceTranslationForm,
} from '../components/management/AlternanceTranslationsEditor.tsx';

type ContractType = 'INTERNSHIP' | 'APPRENTICESHIP' | 'WORK_STUDY';
type Locale = 'fr' | 'en' | 'ar';
const empty = {
  title: '',
  slug: '',
  description: '',
  contractType: 'INTERNSHIP' as ContractType,
  startDate: '',
  endDate: '',
  location: '',
  skills: '',
  defaultLocale: 'fr' as Locale,
};
export default function OrganizationOffersManagePage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const session = loadSession();
  const token = session?.tokens.accessToken || '';
  const [orgId, setOrgId] = useState('');
  const [items, setItems] = useState<AlternanceOfferResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ ...empty });
  const [translations, setTranslations] = useState<AlternanceTranslationForm[]>(
    [{ locale: 'fr', title: '', description: '', location: '' }]
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const load = useCallback(async () => {
    if (!token || !slug) return;
    const org = await getOrganizationBySlug(token, slug);
    setOrgId(org.id);
    const r = await listOrganizationAlternanceOffers(token, org.id, {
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
        endDate: form.endDate || null,
        location: form.location || null,
        skills: form.skills
          ? form.skills
              .split(',')
              .map((s: string) => s.trim())
              .filter(Boolean)
          : [],
        translations: toAlternanceTranslations(translations),
      };
      if (editing)
        await updateOrganizationAlternanceOffer(token, orgId, editing, payload);
      else await createOrganizationAlternanceOffer(token, orgId, payload);
      setForm({ ...empty });
      setTranslations([
        { locale: 'fr', title: '', description: '', location: '' },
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
        {t('manage.offers')}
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
        <select
          className="form-input"
          value={form.contractType}
          onChange={(e) =>
            setForm({ ...form, contractType: e.target.value as ContractType })
          }
        >
          <option value="INTERNSHIP">INTERNSHIP</option>
          <option value="APPRENTICESHIP">APPRENTICESHIP</option>
          <option value="WORK_STUDY">WORK_STUDY</option>
        </select>
        <input
          className="form-input"
          placeholder={t('catalog.location')}
          value={form.location}
          onChange={(e) => setForm({ ...form, location: e.target.value })}
        />
        <input
          className="form-input"
          type="date"
          value={form.startDate}
          onChange={(e) => setForm({ ...form, startDate: e.target.value })}
          required
        />
        <input
          className="form-input"
          type="date"
          value={form.endDate}
          onChange={(e) => setForm({ ...form, endDate: e.target.value })}
        />
        <input
          className="form-input sm:col-span-2"
          placeholder={t('manage.skills')}
          value={form.skills}
          onChange={(e) => setForm({ ...form, skills: e.target.value })}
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
        <AlternanceTranslationsEditor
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
                  { locale: 'fr', title: '', description: '', location: '' },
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
        {filtered.map((o) => (
          <div
            key={o.id}
            className="card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium">{o.title}</p>
              <p className="text-xs text-ink-500">
                {o.slug} · {o.status} · {o.contractType}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditing(o.id);
                  setForm({
                    title: o.title,
                    slug: o.slug,
                    description: o.description,
                    contractType: o.contractType as ContractType,
                    startDate: o.startDate?.slice(0, 10) || '',
                    endDate: o.endDate?.slice(0, 10) || '',
                    location: o.location || '',
                    skills: (o.skills || []).join(', '),
                    defaultLocale: o.defaultLocale as Locale,
                  });
                  setTranslations(
                    fromAlternanceTranslations(
                      o.translations as unknown as Parameters<
                        typeof fromAlternanceTranslations
                      >[0],
                      {
                        locale: o.defaultLocale as Locale,
                        title: o.title,
                        description: o.description,
                        location: o.location || '',
                      }
                    )
                  );
                }}
              >
                {t('common.edit')}
              </button>
              {o.status !== 'PUBLISHED' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await publishOrganizationAlternanceOffer(
                      token,
                      orgId,
                      o.id
                    );
                    await load();
                  }}
                >
                  {t('common.publish')}
                </button>
              )}
              {o.status !== 'ARCHIVED' && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await archiveOrganizationAlternanceOffer(
                      token,
                      orgId,
                      o.id
                    );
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
