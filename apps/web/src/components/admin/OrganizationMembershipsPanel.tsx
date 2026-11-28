import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { OrganizationMembershipResponse } from '@sit/contract';
import {
  ApiError,
  assignOrganizationMembership,
  listEligibleOrganizationMemberAccounts,
  listOrganizationMemberships,
  updateOrganizationMembership,
  type EligibleOrganizationMemberAccount,
} from '../../api/client.ts';
import Alert, { type AlertTone } from '../ui/Alert.tsx';
import Button from '../ui/Button.tsx';

interface Props {
  token: string;
  organizationId: string;
}

function accountLabel(a: EligibleOrganizationMemberAccount): string {
  const name = [a.firstName, a.lastName].filter(Boolean).join(' ').trim();
  return name ? `${name} — ${a.email}` : a.email;
}

export default function OrganizationMembershipsPanel({
  token,
  organizationId,
}: Props) {
  const [items, setItems] = useState<OrganizationMembershipResponse[]>([]);
  const [eligible, setEligible] = useState<EligibleOrganizationMemberAccount[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [tone, setTone] = useState<AlertTone>('error');
  const [accountId, setAccountId] = useState('');
  const [role, setRole] = useState<
    'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER'
  >('ORGANIZATION_MEMBER');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [memberships, accounts] = await Promise.all([
        listOrganizationMemberships(token, organizationId),
        listEligibleOrganizationMemberAccounts(token, organizationId),
      ]);
      setItems(memberships);
      setEligible(accounts);
      setAccountId((current) =>
        current && accounts.some((a) => a.accountId === current)
          ? current
          : (accounts[0]?.accountId ?? '')
      );
    } catch (e) {
      setTone('error');
      setMessages([
        e instanceof ApiError
          ? e.messages.join(' ')
          : 'Failed to load memberships.',
      ]);
    } finally {
      setLoading(false);
    }
  }, [token, organizationId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    if (!accountId) return;
    setBusy(true);
    setMessages([]);
    try {
      await assignOrganizationMembership(token, organizationId, {
        accountId,
        role,
      });
      setTone('success');
      setMessages(['Membership assigned.']);
      await load();
    } catch (e) {
      setTone('error');
      setMessages([
        e instanceof ApiError
          ? e.messages.join(' ')
          : 'Failed to assign membership.',
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function onUpdate(
    m: OrganizationMembershipResponse,
    patch: {
      role?: 'ORGANIZATION_ADMIN' | 'ORGANIZATION_MEMBER';
      status?: 'ACTIVE' | 'REVOKED';
    }
  ) {
    setBusy(true);
    setMessages([]);
    try {
      await updateOrganizationMembership(token, organizationId, m.id, patch);
      setTone('success');
      setMessages(['Membership updated.']);
      await load();
    } catch (e) {
      setTone('error');
      setMessages([
        e instanceof ApiError
          ? e.messages.join(' ')
          : 'Failed to update membership.',
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card mt-6 p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900 dark:text-white">
        Memberships
      </h2>
      <p className="mt-1 text-sm text-ink-500 dark:text-ink-300">
        Assign organization members from eligible university employee accounts.
        Backend enforces capability and validation.
      </p>
      <div className="mt-4">
        <Alert messages={messages} tone={tone} />
      </div>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]"
        onSubmit={onAssign}
      >
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
            University employee account
          </span>
          <select
            className="form-input"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            disabled={eligible.length === 0 || busy}
          >
            {eligible.length === 0 ? (
              <option value="">No eligible accounts available</option>
            ) : (
              eligible.map((a) => (
                <option key={a.accountId} value={a.accountId}>
                  {accountLabel(a)}
                </option>
              ))
            )}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink-700 dark:text-ink-200">
            Role
          </span>
          <select
            className="form-input"
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            disabled={busy}
          >
            <option value="ORGANIZATION_MEMBER">Organization member</option>
            <option value="ORGANIZATION_ADMIN">Organization admin</option>
          </select>
        </label>
        <div className="flex items-end">
          <Button type="submit" disabled={busy || !accountId}>
            Assign
          </Button>
        </div>
      </form>
      {loading ? (
        <p className="mt-4 text-sm text-ink-500 dark:text-ink-300">
          Loading memberships...
        </p>
      ) : (
        <div
          className="mt-4 overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Memberships"
        >
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-ink-200/70 text-ink-500 dark:border-white/10 dark:text-ink-300">
              <tr>
                <th className="px-2 py-2">Account</th>
                <th className="px-2 py-2">Role</th>
                <th className="px-2 py-2">Status</th>
                <th className="px-2 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr
                  key={m.id}
                  className="border-b border-ink-100 dark:border-white/5"
                >
                  <td className="px-2 py-2 font-mono text-xs text-ink-700 dark:text-ink-200">
                    {m.accountId}
                  </td>
                  <td className="px-2 py-2">{m.role}</td>
                  <td className="px-2 py-2">{m.status}</td>
                  <td className="px-2 py-2">
                    <div className="flex flex-wrap gap-2">
                      {m.status !== 'REVOKED' && (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            void onUpdate(m, { status: 'REVOKED' })
                          }
                        >
                          Revoke
                        </Button>
                      )}
                      {m.status === 'REVOKED' && (
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => void onUpdate(m, { status: 'ACTIVE' })}
                        >
                          Activate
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
                    No memberships found.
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
