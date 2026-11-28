import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listOrganizationProgramsMock = vi.hoisted(() => vi.fn());
const createOrganizationProgramMock = vi.hoisted(() => vi.fn());
const updateOrganizationProgramMock = vi.hoisted(() => vi.fn());
const publishOrganizationProgramMock = vi.hoisted(() => vi.fn());
const archiveOrganizationProgramMock = vi.hoisted(() => vi.fn());
const getProgramPublicationReadinessMock = vi.hoisted(() => vi.fn());

vi.mock('../../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../api/client.ts')>();
  return {
    ...actual,
    listOrganizationPrograms: listOrganizationProgramsMock,
    createOrganizationProgram: createOrganizationProgramMock,
    updateOrganizationProgram: updateOrganizationProgramMock,
    publishOrganizationProgram: publishOrganizationProgramMock,
    archiveOrganizationProgram: archiveOrganizationProgramMock,
    getProgramPublicationReadiness: getProgramPublicationReadinessMock,
  };
});

import OrganizationProgramsPanel from './OrganizationProgramsPanel.tsx';

describe('OrganizationProgramsPanel', () => {
  beforeEach(() => {
    listOrganizationProgramsMock
      .mockReset()
      .mockResolvedValue({ data: [], total: 0, limit: 50, offset: 0 });
    createOrganizationProgramMock.mockReset();
    getProgramPublicationReadinessMock.mockReset();
  });

  it('renders and opens create form', async () => {
    render(<OrganizationProgramsPanel token="t" organizationId="org1" />);
    await waitFor(() => {
      expect(screen.getByText(/No programs found/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: /New program/i }));
    expect(screen.getAllByLabelText(/^Title$/i).length).toBeGreaterThan(0);
  });
});
