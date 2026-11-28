import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { ProgramListResponse, ProgramResponse } from '@sit/contract';
import {
  ApiError,
  archiveOrganizationProgram,
  createOrganizationProgram,
  getProgramPublicationReadiness,
  listOrganizationPrograms,
  publishOrganizationProgram,
  updateOrganizationProgram,
} from '../../api/client.ts';
import Alert, { type AlertTone } from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';
import Field from '../ui/Field.tsx';

interface Props {
  token: string;
  organizationId: string;
}
type Locale = 'fr' | 'en' | 'ar';
type TranslationForm = {
  locale: Locale;
  title: string;
  description: string;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
};
type FormState = {
  title: string;
  slug: string;
  description: string;
  field: string;
  level: string;
  degree: string;
  eligibilityCriteria: string;
  teachingLanguage: string;
  defaultLocale: Locale;
  applicationDeadline: string;
  tuitionFeeAmount: string;
  tuitionFeeCurrency: string;
  translations: TranslationForm[];
};

const emptyTranslation = (locale: Locale): TranslationForm => ({
  locale,
  title: '',
  description: '',
  field: '',
  level: '',
  degree: '',
  eligibilityCriteria: '',
});
const emptyForm = (): FormState => ({
  title: '',
  slug: '',
  description: '',
  field: '',
  level: '',
  degree: '',
  eligibilityCriteria: '',
  teachingLanguage: '',
  defaultLocale: 'fr',
  applicationDeadline: '',
  tuitionFeeAmount: '',
  tuitionFeeCurrency: '',
  translations: [emptyTranslation('fr')],
});

function toLocalInput(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function toIso(local: string) {
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? local : d.toISOString();
}
function err(e: unknown) {
  return e instanceof ApiError
    ? e.messages.join(' ')
    : e instanceof Error
      ? e.message
      : 'Unexpected error.';
}

export default function OrganizationProgramsPanel({
  token,
  organizationId,
}: Props) {
  const [data, setData] = useState<ProgramListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [offset, setOffset] = useState(0);
  const limit = 20;
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [tone, setTone] = useState<AlertTone>('error');
  const [editing, setEditing] = useState<ProgramResponse | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [readiness, setReadiness] = useState<string[] | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await listOrganizationPrograms(token, organizationId, { limit, offset })
      );
    } catch (e) {
      setTone('error');
      setMessages([err(e)]);
    } finally {
      setLoading(false);
    }
  }, [token, organizationId, limit, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  function set<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }
  function openCreate() {
    setEditing(null);
    setCreating(true);
    setForm(emptyForm());
    setReadiness(null);
    setMessages([]);
  }
  function openEdit(p: ProgramResponse) {
    setCreating(false);
    setEditing(p);
    setReadiness(null);
    setMessages([]);
    setForm({
      title: p.title,
      slug: p.slug,
      description: p.description ?? '',
      field: p.field,
      level: p.level,
      degree: p.degree,
      eligibilityCriteria: p.eligibilityCriteria,
      teachingLanguage: p.teachingLanguage,
      defaultLocale: p.defaultLocale,
      applicationDeadline: toLocalInput(p.applicationDeadline),
      tuitionFeeAmount: p.tuitionFeeAmount ?? '',
      tuitionFeeCurrency: p.tuitionFeeCurrency ?? '',
      translations: p.translations.map((t) => ({
        locale: t.locale,
        title: t.title,
        description: t.description ?? '',
        field: t.field,
        level: t.level,
        degree: t.degree,
        eligibilityCriteria: t.eligibilityCriteria,
      })),
    });
  }

  function updateTranslation(locale: Locale, patch: Partial<TranslationForm>) {
    setForm((f) => ({
      ...f,
      translations: f.translations.map((t) =>
        t.locale === locale ? { ...t, ...patch } : t
      ),
    }));
  }
  function toggleLocale(locale: Locale) {
    setForm((f) => {
      const exists = f.translations.some((t) => t.locale === locale);
      if (exists) {
        const next = f.translations.filter((t) => t.locale !== locale);
        return { ...f, translations: next.length ? next : f.translations };
      }
      return {
        ...f,
        translations: [...f.translations, emptyTranslation(locale)],
      };
    });
  }

  function payload() {
    return {
      title: form.title,
      slug: form.slug || undefined,
      description: form.description || null,
      field: form.field,
      level: form.level,
      degree: form.degree,
      eligibilityCriteria: form.eligibilityCriteria,
      teachingLanguage: form.teachingLanguage,
      defaultLocale: form.defaultLocale,
      applicationDeadline: toIso(form.applicationDeadline),
      tuitionFeeAmount:
        form.tuitionFeeAmount === '' ? null : Number(form.tuitionFeeAmount),
      tuitionFeeCurrency: form.tuitionFeeCurrency || null,
      translations: form.translations.map((t) => ({
        ...t,
        description: t.description || null,
      })),
    };
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessages([]);
    try {
      if (editing)
        await updateOrganizationProgram(
          token,
          organizationId,
          editing.id,
          payload()
        );
      else await createOrganizationProgram(token, organizationId, payload());
      setTone('success');
      setMessages([editing ? 'Program updated.' : 'Program created.']);
      setCreating(false);
      setEditing(null);
      await load();
    } catch (e) {
      setTone('error');
      setMessages([err(e)]);
    } finally {
      setBusy(false);
    }
  }

  async function onAction(p: ProgramResponse, action: 'publish' | 'archive') {
    setBusy(true);
    setMessages([]);
    try {
      if (action === 'publish')
        await publishOrganizationProgram(token, organizationId, p.id);
      else await archiveOrganizationProgram(token, organizationId, p.id);
      setTone('success');
      setMessages([
        action === 'publish' ? 'Program published.' : 'Program archived.',
      ]);
      await load();
    } catch (e) {
      setTone('error');
      setMessages([err(e)]);
    } finally {
      setBusy(false);
    }
  }

  async function checkReadiness(p: ProgramResponse) {
    setBusy(true);
    setMessages([]);
    setReadiness(null);
    try {
      const r = await getProgramPublicationReadiness(
        token,
        organizationId,
        p.id
      );
      setReadiness(r.ready ? ['Ready for publication.'] : r.errors);
      setTone(r.ready ? 'success' : 'error');
      if (r.ready) setMessages(['Ready for publication.']);
    } catch (e) {
      setTone('error');
      setMessages([err(e)]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mt-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
            Programs
          </h2>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
            Create, edit, publish/archive, and check readiness. Backend enforces
            capability and publication rules.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={busy || loading}
            onClick={() => void load()}
          >
            Refresh
          </Button>
          <Button type="button" disabled={busy} onClick={openCreate}>
            New program
          </Button>
        </div>
      </div>
      <div className="mt-4">
        <Alert messages={messages} tone={tone} />
      </div>
      {readiness && readiness.length > 0 && tone === 'error' && (
        <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-200">
          <p className="font-medium">Readiness issues</p>
          <ul className="mt-1 list-inside list-disc">
            {readiness.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {(creating || editing) && (
        <form
          className="mt-6 space-y-4 rounded-xl border border-ink-200/70 p-4 dark:border-white/10"
          onSubmit={onSave}
        >
          <h3 className="font-medium text-ink-900 dark:text-white">
            {editing ? 'Edit program' : 'Create program'}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Title"
              name="progTitle"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              required
            />
            <Field
              label="Slug (optional)"
              name="progSlug"
              value={form.slug}
              onChange={(e) => set('slug', e.target.value)}
            />
            <Field
              label="Field"
              name="progField"
              value={form.field}
              onChange={(e) => set('field', e.target.value)}
              required
            />
            <Field
              label="Level"
              name="progLevel"
              value={form.level}
              onChange={(e) => set('level', e.target.value)}
              required
            />
            <Field
              label="Degree"
              name="progDegree"
              value={form.degree}
              onChange={(e) => set('degree', e.target.value)}
              required
            />
            <Field
              label="Teaching language"
              name="progTeach"
              value={form.teachingLanguage}
              onChange={(e) => set('teachingLanguage', e.target.value)}
              required
            />
            <label className="text-sm">
              <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
                Default locale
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
            <Field
              label="Application deadline"
              name="progDeadline"
              type="datetime-local"
              value={form.applicationDeadline}
              onChange={(e) => set('applicationDeadline', e.target.value)}
              required
            />
            <Field
              label="Tuition amount"
              name="progTuition"
              type="number"
              step="0.01"
              value={form.tuitionFeeAmount}
              onChange={(e) => set('tuitionFeeAmount', e.target.value)}
            />
            <Field
              label="Tuition currency (ISO-3)"
              name="progCurrency"
              value={form.tuitionFeeCurrency}
              onChange={(e) => set('tuitionFeeCurrency', e.target.value)}
            />
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
              Description
            </span>
            <textarea
              className="form-input min-h-24"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
              Eligibility criteria
            </span>
            <textarea
              className="form-input min-h-24"
              value={form.eligibilityCriteria}
              onChange={(e) => set('eligibilityCriteria', e.target.value)}
              required
            />
          </label>

          <div>
            <p className="text-sm font-medium text-ink-700 dark:text-ink-200">
              Translations
            </p>
            <div className="mt-2 flex gap-3">
              {(['fr', 'en', 'ar'] as const).map((l) => (
                <label key={l} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.translations.some((t) => t.locale === l)}
                    onChange={() => toggleLocale(l)}
                  />
                  {l.toUpperCase()}
                </label>
              ))}
            </div>
            <div className="mt-3 space-y-4">
              {form.translations.map((t) => (
                <div
                  key={t.locale}
                  className="rounded-lg border border-ink-200/70 p-3 dark:border-white/10"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
                    {t.locale.toUpperCase()}
                  </p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <Field
                      label="Title"
                      name={`${t.locale}-title`}
                      value={t.title}
                      onChange={(e) =>
                        updateTranslation(t.locale, { title: e.target.value })
                      }
                      required
                    />
                    <Field
                      label="Field"
                      name={`${t.locale}-field`}
                      value={t.field}
                      onChange={(e) =>
                        updateTranslation(t.locale, { field: e.target.value })
                      }
                      required
                    />
                    <Field
                      label="Level"
                      name={`${t.locale}-level`}
                      value={t.level}
                      onChange={(e) =>
                        updateTranslation(t.locale, { level: e.target.value })
                      }
                      required
                    />
                    <Field
                      label="Degree"
                      name={`${t.locale}-degree`}
                      value={t.degree}
                      onChange={(e) =>
                        updateTranslation(t.locale, { degree: e.target.value })
                      }
                      required
                    />
                  </div>
                  <label className="mt-3 block text-sm">
                    <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
                      Description
                    </span>
                    <textarea
                      className="form-input min-h-20"
                      value={t.description}
                      onChange={(e) =>
                        updateTranslation(t.locale, {
                          description: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="mt-3 block text-sm">
                    <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
                      Eligibility criteria
                    </span>
                    <textarea
                      className="form-input min-h-20"
                      value={t.eligibilityCriteria}
                      onChange={(e) =>
                        updateTranslation(t.locale, {
                          eligibilityCriteria: e.target.value,
                        })
                      }
                      required
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save program'}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="mt-4 text-sm text-ink-500 dark:text-ink-300">
          Loading programs...
        </p>
      ) : (
        <div
          className="mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Programs"
        >
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-ink-200/70 text-ink-500 dark:border-white/10 dark:text-ink-300">
              <tr>
                <th className="px-2 py-2">Title</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">Deadline</th>
                <th className="px-2 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(data?.data ?? []).map((p) => (
                <tr
                  key={p.id}
                  className="border-b border-ink-100 dark:border-white/5"
                >
                  <td className="px-2 py-2">
                    <div className="font-medium text-ink-900 dark:text-white">
                      {p.title}
                    </div>
                    <div className="text-xs text-ink-500 dark:text-ink-300">
                      {p.slug}
                    </div>
                  </td>
                  <td className="px-2 py-2">{p.status}</td>
                  <td className="px-2 py-2">
                    {new Date(p.applicationDeadline).toLocaleDateString()}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => openEdit(p)}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => void checkReadiness(p)}
                      >
                        Readiness
                      </Button>
                      {p.status !== 'PUBLISHED' && (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void onAction(p, 'publish')}
                        >
                          Publish
                        </Button>
                      )}
                      {p.status !== 'ARCHIVED' && (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void onAction(p, 'archive')}
                        >
                          Archive
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {(data?.data.length ?? 0) === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-2 py-4 text-ink-500 dark:text-ink-300"
                  >
                    No programs found or access denied.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="mt-3 flex items-center justify-between text-sm text-ink-500 dark:text-ink-300">
            <p>{data ? `Showing ${data.data.length} of ${data.total}` : ''}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy || offset === 0}
                onClick={() => setOffset((o) => Math.max(0, o - limit))}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy || !data || offset + limit >= data.total}
                onClick={() => setOffset((o) => o + limit)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
