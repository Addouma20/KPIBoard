/* @vitest-environment jsdom */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import DeveloperCompletedComplexityCard from '../components/kpi-cards/DeveloperCompletedComplexityCard';
import type { SprintDeveloperCompletedComplexityResult } from '../types/kpi.types';

const mockResult: SprintDeveloperCompletedComplexityResult = {
  sprintId: 42,
  sprintName: 'Sprint 42',
  totalCompletedStoryPoints: 13,
  totalEligibleIssueCount: 4,
  totalEligibleIssuesWithoutStoryPoints: 1,
  developers: [
    {
      displayName: 'Alice Martin',
      displayedIssueCount: 3,
      eligibleIssueCount: 2,
      completedStoryPoints: 8,
      eligibleIssuesWithoutStoryPoints: 1,
    },
    {
      displayName: 'Bob Durand',
      displayedIssueCount: 2,
      eligibleIssueCount: 2,
      completedStoryPoints: 5,
      eligibleIssuesWithoutStoryPoints: 0,
    },
  ],
};

describe('DeveloperCompletedComplexityCard', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResult,
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches completed complexity for the selected sprint and renders developer rows', async () => {
    render(<DeveloperCompletedComplexityCard sprintId={42} />);

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/kpi/developer-completed-complexity?sprintId=42');
    });

    expect(await screen.findByText('Alice Martin')).toBeTruthy();
    expect(screen.getByText('Bob Durand')).toBeTruthy();
    expect(screen.getByText('13')).toBeTruthy();
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText(/1 issue éligible sans points de complexité/)).toBeTruthy();
  });

  it('renders an empty state when no developers exist', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async (): Promise<SprintDeveloperCompletedComplexityResult> => ({
        sprintId: 42,
        sprintName: 'Sprint 42',
        totalCompletedStoryPoints: 0,
        totalEligibleIssueCount: 0,
        totalEligibleIssuesWithoutStoryPoints: 0,
        developers: [],
      }),
    }));

    render(<DeveloperCompletedComplexityCard sprintId={42} />);

    expect(await screen.findByText('Aucune donnée disponible pour ce sprint.')).toBeTruthy();
  });

  it('renders API errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: { message: 'Erreur Jira' } }),
    }));

    render(<DeveloperCompletedComplexityCard sprintId={42} />);

    expect(await screen.findByText('Erreur Jira')).toBeTruthy();
  });
});