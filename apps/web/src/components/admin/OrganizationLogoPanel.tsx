import { useState, type ChangeEvent } from 'react';
import { ApiError, updateOrganization, uploadFile } from '../../api/client.ts';
import Alert, { type AlertTone } from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';

interface Props {
  token: string;
  organizationId: string;
  logoUploadId: string | null;
  onUpdated: () => Promise<void> | void;
}

export default function OrganizationLogoPanel({
  token,
  organizationId,
  logoUploadId,
  onUpdated,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [tone, setTone] = useState<AlertTone>('error');

  async function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessages([]);
    try {
      const upload = await uploadFile(token, file, 'ORGANIZATION_LOGO');
      await updateOrganization(token, organizationId, {
        logoUploadId: upload.id,
      });
      setTone('success');
      setMessages(['Logo uploaded and saved.']);
      await onUpdated();
    } catch (error) {
      setTone('error');
      setMessages(
        error instanceof ApiError ? error.messages : ['Upload failed.']
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function removeLogo() {
    setBusy(true);
    setMessages([]);
    try {
      await updateOrganization(token, organizationId, { logoUploadId: null });
      setTone('success');
      setMessages(['Logo removed.']);
      await onUpdated();
    } catch (error) {
      setTone('error');
      setMessages(
        error instanceof ApiError ? error.messages : ['Failed to remove logo.']
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mt-6 p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
        Logo
      </h2>
      <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
        PNG/JPEG, max 2MB, square. Server validates file type, size, and
        dimensions.
      </p>
      <div className="mt-4">
        <Alert messages={messages} tone={tone} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className={busy ? 'opacity-60' : ''}>
          <span className="sr-only">Upload logo</span>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={onFileChange}
            disabled={busy}
            className="block text-sm text-ink-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-700 dark:text-ink-300 dark:file:bg-brand-500/10 dark:file:text-brand-200"
          />
        </label>
        {logoUploadId && (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => void removeLogo()}
          >
            Remove logo
          </Button>
        )}
      </div>
    </div>
  );
}
