/* @vitest-environment jsdom */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import KPIDevCards from '../components/kpi-cards/KPIDevCards';
import type { IAComparisonResult } from '../types/kpi.types';

vi.mock('../components/kpi-cards/USDevDetailCard', () => ({
  default: () => <div data-testid="us-detail-card" />,
}));

const mockResult: IAComparisonResult = {
  periodLabel: 'Sprint 42',
  ia: {
    avgLeadTimeHours: 45,
    avgCycleDevTimeHours: 18,
    avgPickupTimeHours: 4,
    avgDevActiveTimeHours: 18,
    avgMRIterations: 1.2,
    avgReworkCount: 0.2,
    totalReworkCount: 1,
    totalMRWithReviewData: 5,
    bugsPerUSRatio: 0.1,
    firstTimeRightPercent: 80,
    completionRatePercent: 80,
    totalUS: 5,
    cycleDevUSCount: 5,
    avgStoryPoints: null,
  },
  nonIA: {
    avgLeadTimeHours: 54,
    avgCycleDevTimeHours: 27,
    avgPickupTimeHours: 6,
    avgDevActiveTimeHours: 27,
    avgMRIterations: 1.6,
    avgReworkCount: 0.6,
    totalReworkCount: 3,
    totalMRWithReviewData: 5,
    bugsPerUSRatio: 0.2,
    firstTimeRightPercent: 30,
    completionRatePercent: 30,
    totalUS: 5,
    cycleDevUSCount: 5,
    avgStoryPoints: null,
  },
  deltas: {
    leadTimeDeltaPercent: -16.7,
    cycleDevTimeDeltaPercent: -33.3,
    pickupTimeDeltaPercent: -33.3,
    devActiveTimeDeltaPercent: -33.3,
    mrIterationsDeltaPercent: -25,
    bugsPerUSDeltaPercent: -50,
    firstTimeRightDeltaPercent: 166.7,
  },
  insights: [],
  dataQuality: {
    totalIssues: 10,
    excludedOutliers: 0,
    missingData: 0,
    confidence: 'high',
    warnings: [],
  },
};

describe('KPIDevCards', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockResult,
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses sprintId for ia-comparison in scrum mode and shows direct human autonomy value', async () => {
    render(
      <KPIDevCards
        projectKey="PROJ"
        startDate="2026-01-01"
        endDate="2026-01-31"
        sprintId={42}
        statuses={[]}
      />,
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith('/api/kpi/ia-comparison?sprintId=42');
    });

    await waitFor(() => {
      expect(screen.getAllByText('30%').length).toBeGreaterThan(0);
    });

    expect(screen.getByText('Dev IA Workflow')).toBeTruthy();
    expect(screen.getByText('Dev Humain/IA GEN')).toBeTruthy();
    expect(screen.queryAllByText('70%').length).toBe(0);
  });
});
