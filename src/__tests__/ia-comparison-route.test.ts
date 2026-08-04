import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';

const calculateIAComparisonMock = vi.fn();

const mockClient = {
  getConfig: vi.fn().mockReturnValue({ workflowServiceAccount: 'svc-workflow' }),
};

vi.mock('../clients/jira-client', () => ({
  hasJiraClient: vi.fn(() => true),
  getJiraClient: vi.fn(() => mockClient),
}));

vi.mock('../kpi/us-completion-rate.kpi', () => ({
  calculateUSCompletionRate: vi.fn(),
  getSprintHistory: vi.fn(),
}));

vi.mock('../kpi/mr-iterations.kpi', () => ({
  calculateMRIterations: vi.fn(),
  calculateSprintMRIterations: vi.fn(),
}));

vi.mock('../kpi/lead-cycle-time.kpi', () => ({
  calculateLeadCycleTime: vi.fn(),
  calculateSprintLeadCycleTime: vi.fn(),
}));

vi.mock('../kpi/bugs-per-us.kpi', () => ({
  getBugsForIssue: vi.fn(),
  calculateSprintBugs: vi.fn(),
}));

vi.mock('../kpi/ia-comparison.kpi', () => ({
  calculateIAComparison: calculateIAComparisonMock,
  calculateROIMetrics: vi.fn(),
  calculateIAUSDetails: vi.fn(),
}));

vi.mock('../kpi/dev-ranking.kpi', () => ({
  calculateSprintDevRanking: vi.fn(),
}));

vi.mock('../kpi/kanban-kpi', () => ({
  calculateKanbanAllKPIs: vi.fn(),
  calculateKanbanDevRanking: vi.fn(),
}));

vi.mock('../kpi/status-distribution.kpi', () => ({
  calculateStatusDistribution: vi.fn(),
  calculateKanbanStatusDistribution: vi.fn(),
}));

vi.mock('../kpi/kanban-trend.kpi', () => ({
  calculateKanbanTrend: vi.fn(),
}));

vi.mock('../kpi/insights', () => ({
  generateAllInsights: vi.fn(),
}));

describe('GET /api/kpi/ia-comparison', () => {
  let server: ReturnType<express.Express['listen']> | null = null;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    const { default: router } = await import('../api/kpi.routes');
    app.use('/api/kpi', router);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server?.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    calculateIAComparisonMock.mockReset();
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      if (!server) {
        resolve();
        return;
      }
      server.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  it('uses sprint scope when sprintId is provided', async () => {
    calculateIAComparisonMock.mockResolvedValueOnce({
      success: true,
      data: {
        periodLabel: 'Sprint 42',
        ia: { totalUS: 1 },
        nonIA: { totalUS: 1 },
        deltas: {},
        insights: [],
        dataQuality: { confidence: 'high', warnings: [], totalIssues: 2, excludedOutliers: 0, missingData: 0 },
      },
    });

    const res = await fetch(`${baseUrl}/api/kpi/ia-comparison?sprintId=42`);
    expect(res.status).toBe(200);
    expect(calculateIAComparisonMock).toHaveBeenCalledTimes(1);
    expect(calculateIAComparisonMock.mock.calls[0]?.[1]).toEqual({ sprintId: 42 });
  });

  it('falls back to date range scope when sprintId is absent', async () => {
    calculateIAComparisonMock.mockResolvedValueOnce({
      success: true,
      data: {
        periodLabel: '2026-01-01 → 2026-01-31',
        ia: { totalUS: 1 },
        nonIA: { totalUS: 1 },
        deltas: {},
        insights: [],
        dataQuality: { confidence: 'high', warnings: [], totalIssues: 2, excludedOutliers: 0, missingData: 0 },
      },
    });

    const res = await fetch(`${baseUrl}/api/kpi/ia-comparison?projectKey=PROJ&startDate=2026-01-01&endDate=2026-01-31`);
    expect(res.status).toBe(200);
    expect(calculateIAComparisonMock).toHaveBeenCalledTimes(1);
    expect(calculateIAComparisonMock.mock.calls[0]?.[1]).toEqual({
      projectKey: 'PROJ',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });
  });
});
