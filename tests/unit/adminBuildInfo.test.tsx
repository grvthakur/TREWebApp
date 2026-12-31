import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import appLayoutSrc from '../../src/layouts/AppLayout.tsx?raw';
import { AdminBuildInfoButton, formatIstDateTime } from '../../src/components/AdminBuildInfoButton';

const SAMPLE_BUILD_INFO = {
  appVersion: '1.0.0',
  environment: 'Production',
  branch: 'main',
  fullSha: '2ee41915fd8de426b2404496db438bfce766565c',
  shortSha: '2ee4191',
  commitMessage: 'feat(gs-phase2): sample commit',
  commitDate: '2026-12-30T16:52:00Z',
  builtAt: '2026-12-30T16:53:00Z',
  deployedAt: null,
  deploymentStatus: 'Building (CI)',
  workflowRunNumber: 42,
  workflowUrl: 'https://github.com/grvthakur/TREWebApp/actions/runs/42',
  repositoryUrl: 'https://github.com/grvthakur/TREWebApp',
  commitUrl: 'https://github.com/grvthakur/TREWebApp/commit/2ee41915fd8de426b2404496db438bfce766565c',
  latestChangesUrl: 'https://github.com/grvthakur/TREWebApp/commits/main',
  stats: {
    totalUniqueMcqs: 7501,
    officialPyqs: 520,
    studyLessons: 266,
    textbooks: 18,
    textbookChapters: 188,
    mockTests: 30,
    dailyQuizzes: 90,
    weeklyTests: 12,
    generalStudiesQuestions: 1247,
    mathAndReasoningQuestions: 657,
    englishSubjectQuestions: 5594,
  },
};

describe('AdminBuildInfoButton', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, json: async () => SAMPLE_BUILD_INFO })) as unknown as typeof fetch,
    );
  });

  it('does NOT render at all for students, guests, or unauthenticated users', () => {
    const { container } = render(<AdminBuildInfoButton isAdminVerified={false} />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole('button', { name: /deployment and application information/i })).toBeNull();
  });

  it('opens popover for verified admin, shows metadata & Unavailable deploy time, and closes on Escape', async () => {
    render(<AdminBuildInfoButton isAdminVerified={true} />);
    const btn = screen.getByRole('button', { name: /deployment and application information/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByText(/7,501/)).toBeInTheDocument();
    });
    expect(screen.getByText(/2ee4191/)).toBeInTheDocument();
    expect(screen.getByText(/18 \/ 188/)).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('formats timestamps cleanly in IST and handles missing values gracefully', () => {
    expect(formatIstDateTime(null)).toBe('Unavailable');
    expect(formatIstDateTime('bad-date')).toBe('Unavailable');
    expect(formatIstDateTime('2026-12-30T16:53:00Z')).toContain('IST');
  });

  it('mounts AdminBuildInfoButton strictly under showAdminUI (userRole === admin && adminViewMode === admin)', () => {
    expect(appLayoutSrc).toContain("const showAdminUI = isAdminVerified && adminViewMode === 'admin';");
    expect(appLayoutSrc).toContain('{showAdminUI && <AdminBuildInfoButton isAdminVerified={showAdminUI} />}');
    expect(appLayoutSrc).not.toContain('<AdminBuildInfoButton isAdminVerified={isAdminVerified} />');
  });

  it('immediately unmounts button and closes open popover when switching from Admin Portal to Student Portal', async () => {
    const { rerender } = render(<AdminBuildInfoButton isAdminVerified={true} />);
    const btn = screen.getByRole('button', { name: /deployment and application information/i });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());

    rerender(<AdminBuildInfoButton isAdminVerified={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /deployment and application information/i })).toBeNull();
  });
});
