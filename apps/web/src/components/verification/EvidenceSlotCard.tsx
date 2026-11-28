import { useState, type ChangeEvent } from 'react';
import type { UploadPurpose, UploadResponse } from '@sit/contract';
import { uploadFile } from '../../api/client.ts';
import { loadSession } from '../../auth/session.ts';
import DocumentPreviewDialog from '../profile/DocumentPreviewDialog.tsx';
import Alert from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';
import Select from '../ui/Select.tsx';
import StatusBadge from '../ui/StatusBadge.tsx';
import {
  formatFileSize,
  isPreviewable,
  type DocumentMetadata,
} from '../../lib/documents.ts';
import {
  verificationErrorMessages,
  VERIFICATION_SLOT_LABELS,
} from '../../lib/verification.ts';

interface EvidenceSlotCardProps {
  slot: 'IDENTITY' | 'DIPLOMA';
  uploads: readonly UploadResponse[];
  selectedId: string;
  excludedId?: string;
  onSelect: (id: string) => void;
  onUploaded: (upload: UploadResponse) => void;
}

const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_BYTES = 5 * 1024 * 1024;

function purposeFor(slot: 'IDENTITY' | 'DIPLOMA'): UploadPurpose {
  return slot === 'IDENTITY' ? 'VERIFICATION_IDENTITY' : 'VERIFICATION_DIPLOMA';
}

function validateFile(file: File): string[] {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return ['Use a PDF, JPEG or PNG file.'];
  }
  if (file.size > MAX_BYTES) {
    return ['The file must be 5 MB or smaller.'];
  }
  return [];
}

/** One of the two mandatory evidence slots, with owned-upload selection. */
export default function EvidenceSlotCard({
  slot,
  uploads,
  selectedId,
  excludedId,
  onSelect,
  onUploaded,
}: EvidenceSlotCardProps) {
  const [errors, setErrors] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<DocumentMetadata | null>(null);
  const label = VERIFICATION_SLOT_LABELS[slot];
  const slotUploads = uploads.filter(
    (upload) => upload.purpose === purposeFor(slot)
  );
  const selected = slotUploads.find((upload) => upload.id === selectedId);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    const invalid = validateFile(file);
    if (invalid.length > 0) {
      setErrors(invalid);
      return;
    }
    const session = loadSession();
    if (!session) {
      setErrors(['Sign in to upload evidence.']);
      return;
    }
    setUploading(true);
    setErrors([]);
    try {
      const upload = await uploadFile(
        session.tokens.accessToken,
        file,
        purposeFor(slot)
      );
      onUploaded(upload);
      onSelect(upload.id);
    } catch (error) {
      setErrors(verificationErrorMessages(error));
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="card p-5" aria-labelledby={`slot-${slot}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`slot-${slot}-title`} className="text-base font-semibold">
          {label}
        </h3>
        <StatusBadge tone="neutral">Required</StatusBadge>
      </div>

      <div className="mt-5 space-y-4">
        <Select
          label={`Choose ${label.toLowerCase()}`}
          name={`${slot.toLowerCase()}-upload-id`}
          value={selectedId}
          onChange={(event) => onSelect(event.target.value)}
          placeholder="Choose an uploaded file"
          hint="Only files uploaded for this slot are listed."
          options={slotUploads.map((upload) => ({
            value: upload.id,
            label: `${upload.originalName} — ${formatFileSize(upload.size)}${
              upload.id === excludedId ? ' (used in the other slot)' : ''
            }`,
            disabled: upload.id === excludedId,
          }))}
        />

        <div>
          <label className="form-label" htmlFor={`${slot}-file`}>
            Or upload a new file
          </label>
          <input
            id={`${slot}-file`}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={handleFile}
            disabled={uploading}
            className="block w-full text-sm text-ink-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-500 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-brand-600 dark:text-ink-300"
          />
          <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
            PDF, JPEG or PNG · maximum 5 MB
          </p>
        </div>

        {selected && isPreviewable(selected) ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPreview(selected)}
          >
            Preview {selected.originalName}
          </Button>
        ) : null}

        <Alert messages={errors} />
        {uploading ? (
          <p role="status" className="text-sm text-ink-600 dark:text-ink-300">
            Uploading…
          </p>
        ) : null}
      </div>

      {preview ? (
        <DocumentPreviewDialog
          document={preview}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </section>
  );
}
