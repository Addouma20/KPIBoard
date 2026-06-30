/* @vitest-environment jsdom */

import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CompletionRateCard from '../components/kpi-cards/CompletionRateCard';
import MRIterationsCard from '../components/kpi-cards/MRIterationsCard';
import LeadCycleTimeCard from '../components/kpi-cards/LeadCycleTimeCard';
import BugsPerUSCard from '../components/kpi-cards/BugsPerUSCard';
import type {
  SprintBugsResult,
  SprintLeadCycleTimeResult,
  SprintMRIterationsResult,
  USCompletionRateResult,
} from '../types/kpi.types';

describe('KPI tooltip formula consistency', () => {
  it('CompletionRateCard shows formula substitution matching displayed KPI value', () => {
    const data: USCompletionRateResult = {
      sprintId: 1,
      sprintName: 'Sprint 1',
      totalUS: 15,
      doneByWorkflow: 9,
      doneManually: 3,
      remaining: 3,
      completionRatePercent: 80,
      workflowRatePercent: 75,
    };

    render(<CompletionRateCard data={data} isLoading={false} error={null} />);

    expect(screen.getAllByText('75.0%', { exact: false }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('80.0% complétées', { exact: false })).toBeTruthy();

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toContain('= 9 / 12 × 100 = 75.0%');
    expect(tooltip.textContent).toContain('= 12 / 15 × 100 = 80.0%');
  });

  it('MRIterationsCard shows exact substitutions for approval rate and rework index', () => {
    const data: SprintMRIterationsResult = {
      sprintId: 1,
      sprintName: 'Sprint 1',
      averageIterations: 1.5,
      medianIterations: 1,
      maxIterations: 3,
      averageReworkCount: 0.8,
      totalReworkCount: 4,
      distribution: {
        oneIteration: 3,
        twoIterations: 4,
        threeOrMore: 1,
        unavailable: 2,
      },
      firstTimeRightPercent: 37.5,
      issueDetails: [],
    };

    render(<MRIterationsCard data={data} isLoading={false} error={null} />);

    expect(screen.getAllByText('37.5%', { exact: false }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('0.5').length).toBeGreaterThanOrEqual(1);

    const tooltips = screen.getAllByRole('tooltip');
    expect(tooltips[0]?.textContent).toContain('= 3 / 8 × 100 = 37.5%');
    expect(tooltips[1]?.textContent).toContain('= 4 / 8 = 0.5');
  });

  it('LeadCycleTimeCard shows hour-to-day substitution matching displayed metric', () => {
    const data: SprintLeadCycleTimeResult = {
      sprintId: 1,
      sprintName: 'Sprint 1',
      leadTime: { averageHours: null, medianHours: null, p85Hours: null, minHours: null, maxHours: null, sampleSize: 0 },
      ticketToMerge: { averageHours: 42, medianHours: 36, p85Hours: 54, minHours: 9, maxHours: 72, sampleSize: 7 },
      cycleTime: { averageHours: null, medianHours: null, p85Hours: null, minHours: null, maxHours: null, sampleSize: 0 },
      cycleDevTime: { averageHours: null, medianHours: null, p85Hours: null, minHours: null, maxHours: null, sampleSize: 0 },
      pickupTime: { averageHours: null, medianHours: null, p85Hours: null, minHours: null, maxHours: null, sampleSize: 0 },
      devActiveTime: { averageHours: null, medianHours: null, p85Hours: null, minHours: null, maxHours: null, sampleSize: 0 },
      codeReviewTime: { averageHours: null, medianHours: null, p85Hours: null, minHours: null, maxHours: null, sampleSize: 0 },
      issueDetails: [],
      wipCount: 2,
    };

    render(<LeadCycleTimeCard data={data} isLoading={false} error={null} />);

    expect(screen.getAllByText('4.0j', { exact: false }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('85e percentile ≤ 6.0j · WIP : 2 · 0 US')).toBeTruthy();

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toContain('= 36h / 9 = 4.0j');
    expect(tooltip.textContent).toContain('= 54h / 9 = 6.0j');
  });

  it('BugsPerUSCard shows exact ratio substitution matching displayed value', () => {
    const data: SprintBugsResult = {
      sprintId: 1,
      sprintName: 'Sprint 1',
      totalBugs: 5,
      totalActiveBugs: 3,
      totalResolvedBugs: 2,
      bugsPerUSRatio: 1.2,
      activeBugsPerUSRatio: 0.7,
      topBuggyUS: [],
      severityDistribution: {
        blocker: 1,
        critical: 1,
        major: 2,
        minor: 1,
      },
      issueDetails: [
        {
          issueKey: 'US-1',
          summary: 'A',
          totalBugs: 2,
          activeBugs: 1,
          resolvedBugs: 1,
          bugs: [],
          weightedBugScore: 3,
          bugsBySeverity: { blocker: 0, critical: 1, major: 1, minor: 0 },
        },
        {
          issueKey: 'US-2',
          summary: 'B',
          totalBugs: 2,
          activeBugs: 2,
          resolvedBugs: 0,
          bugs: [],
          weightedBugScore: 4,
          bugsBySeverity: { blocker: 1, critical: 0, major: 1, minor: 0 },
        },
        {
          issueKey: 'US-3',
          summary: 'C',
          totalBugs: 1,
          activeBugs: 0,
          resolvedBugs: 1,
          bugs: [],
          weightedBugScore: 1,
          bugsBySeverity: { blocker: 0, critical: 0, major: 0, minor: 1 },
        },
      ],
    };

    render(<BugsPerUSCard data={data} isLoading={false} error={null} />);

    expect(screen.getByText('1.67')).toBeTruthy();

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent).toContain('= 5 / 3 = 1.67');
  });
});
