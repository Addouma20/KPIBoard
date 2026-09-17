/* @vitest-environment jsdom */

import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import USDevDetailCard from '../components/kpi-cards/USDevDetailCard';

describe('USDevDetailCard labels', () => {
  it('renders the IA workflow title', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        iaIssues: [],
        nonIAIssues: [],
        iaDisplayIssues: [],
        nonIADisplayIssues: [],
        iaHiddenCount: 0,
        nonIAHiddenCount: 0,
      }),
    }));

    render(
      <USDevDetailCard
        mode="ia"
        projectKey="PROJ"
        startDate="2026-01-01"
        endDate="2026-01-31"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('US Dev IA Workflow')).toBeTruthy();
    });

    vi.unstubAllGlobals();
  });

  it('renders the human ai gen title', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        iaIssues: [],
        nonIAIssues: [],
        iaDisplayIssues: [],
        nonIADisplayIssues: [],
        iaHiddenCount: 0,
        nonIAHiddenCount: 0,
      }),
    }));

    render(
      <USDevDetailCard
        mode="human"
        projectKey="PROJ"
        startDate="2026-01-01"
        endDate="2026-01-31"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('US Dev Humain/IA GEN')).toBeTruthy();
    });

    vi.unstubAllGlobals();
  });

  it('renders bugs and issues without cycle dev in the same table', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        iaIssues: [],
        nonIAIssues: [],
        iaDisplayIssues: [
          {
            key: 'IA-1',
            summary: 'US visible',
            status: 'Done',
            issueType: 'Story',
            storyPoints: 5,
            cycleDevTimeHours: 9,
            cycleDevTimeDays: 1,
            bugsCount: 2,
            assignee: 'Alice',
            contributors: ['Alice'],
            reviewBackAndForthCount: 1,
          },
          {
            key: 'IA-2',
            summary: 'US sans cycle',
            status: 'In Progress',
            issueType: 'Story',
            storyPoints: null,
            cycleDevTimeHours: null,
            cycleDevTimeDays: null,
            bugsCount: 0,
            assignee: 'Bob',
            contributors: [],
            reviewBackAndForthCount: null,
          },
          {
            key: 'BUG-1',
            summary: 'Bug visible',
            status: 'Done',
            issueType: 'Bug',
            storyPoints: 2,
            cycleDevTimeHours: null,
            cycleDevTimeDays: null,
            bugsCount: 0,
            assignee: 'Charlie',
            contributors: ['Charlie'],
            reviewBackAndForthCount: null,
          },
        ],
        nonIADisplayIssues: [],
        iaHiddenCount: 0,
        nonIAHiddenCount: 0,
      }),
    }));

    render(
      <USDevDetailCard
        mode="ia"
        projectKey="PROJ"
        startDate="2026-01-01"
        endDate="2026-01-31"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('3 issues')).toBeTruthy();
    });

    expect(screen.getByText('IA-1')).toBeTruthy();
    expect(screen.getByText('IA-2')).toBeTruthy();
    expect(screen.getByText('BUG-1')).toBeTruthy();
    expect(screen.getByText('Complexité (SP)')).toBeTruthy();
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getAllByText('2')).toHaveLength(2);
    expect(screen.getByText('Bug')).toBeTruthy();
    expect(screen.getAllByText('US').length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);

    vi.unstubAllGlobals();
  });
});