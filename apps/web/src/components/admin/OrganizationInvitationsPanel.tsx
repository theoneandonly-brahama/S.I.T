import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { OrganizationInvitationResponse } from '@sit/contract';
import {
  ApiError,
  approveOrganizationInvitation,
  createOrganizationInvitation,
  listOrganizationInvitations,
  revokeOrganizationInvitation,
} from '../../api/client.ts';
import Alert, { type AlertTone } from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';
import Field from '../ui/Field.tsx';

interface Props {
  token: string;
  organizationId: string;
}

export default function OrganizationInvitationsPanel({
  token,
  organizationId,
}: Props) {
  const [items, setItems] = useState<OrganizationInvitationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [tone, setTone] = useState<AlertTone>('error');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<
    'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER'
  >('ORGANIZATION_MEMBER');
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await listOrganizationInvitations(token, organizationId));
    } catch (e) {
      setTone('error');
      setMessages([
        e instanceof ApiError
          ? e.messages.join(' ')
          : 'Failed to load invitations.',
      ]);
    } finally {
      setLoading(false);
    }
  }, [token, organizationId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessages([]);
    setCreatedToken(null);
    try {
      const res = await createOrganizationInvitation(token, organizationId, {
        email: email.trim(),
        role,
      });
      setTone('success');
      setMessages([
        'Invitation created. Copy the token now; it is not shown again by the API.',
      ]);
      setCreatedToken(res.token);
      setEmail('');
      await load();
    } catch (e) {
      setTone('error');
      setMessages([
        e instanceof ApiError
          ? e.messages.join(' ')
          : 'Failed to create invitation.',
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function onAction(id: string, action: 'revoke' | 'approve') {
    setBusy(true);
    setMessages([]);
    try {
      if (action === 'revoke')
        await revokeOrganizationInvitation(token, organizationId, id);
      else await approveOrganizationInvitation(token, organizationId, id);
      setTone('success');
      setMessages([
        action === 'revoke' ? 'Invitation revoked.' : 'Invitation approved.',
      ]);
      await load();
    } catch (e) {
      setTone('error');
      setMessages([
        e instanceof ApiError
          ? e.messages.join(' ')
          : `Failed to ${action} invitation.`,
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mt-6 p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
        Invitations
      </h2>
      <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
        Create invitations, revoke pending ones, and approve accepted
        invitations (platform admin only for approval).
      </p>
      <div className="mt-4">
        <Alert messages={messages} tone={tone} />
      </div>
      {createdToken && (
        <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
          <p className="font-medium text-ink-900 dark:text-white">
            Invitation token (show once)
          </p>
          <p className="mt-2 break-all font-mono text-xs text-ink-700 dark:text-ink-200">
            {createdToken}
          </p>
        </div>
      )}
      <form
        className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]"
        onSubmit={onCreate}
      >
        <Field
          label="Invite email"
          name="inviteEmail"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
            Role
          </span>
          <select
            className="form-input"
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
          >
            <option value="ORGANIZATION_MEMBER">ORGANIZATION_MEMBER</option>
            <option value="ORGANIZATION_ADMIN">ORGANIZATION_ADMIN</option>
          </select>
        </label>
        <div className="flex items-end">
          <Button type="submit" disabled={busy}>
            Create invite
          </Button>
        </div>
      </form>
      {loading ? (
        <p className="mt-4 text-sm text-ink-500 dark:text-ink-300">
          Loading invitations...
        </p>
      ) : (
        <div
          className="mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Invitations"
        >
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-ink-200/70 text-ink-500 dark:border-white/10 dark:text-ink-300">
              <tr>
                <th className="px-2 py-2">Email</th>
                <th className="px-2 py-2">Role</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((inv) => (
                <tr
                  key={inv.id}
                  className="border-b border-ink-100 dark:border-white/5"
                >
                  <td className="px-2 py-2">{inv.email}</td>
                  <td className="px-2 py-2">{inv.role}</td>
                  <td className="px-2 py-2">{inv.status}</td>
                  <td className="px-2 py-2">
                    <div className="flex flex-wrap gap-2">
                      {inv.status === 'PENDING' && (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void onAction(inv.id, 'revoke')}
                        >
                          Revoke
                        </Button>
                      )}
                      {inv.status === 'ACCEPTED_PENDING_APPROVAL' && (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void onAction(inv.id, 'approve')}
                        >
                          Approve
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-2 py-4 text-ink-500 dark:text-ink-300"
                  >
                    No invitations found or access denied.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
