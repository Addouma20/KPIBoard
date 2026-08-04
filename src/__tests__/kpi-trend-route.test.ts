import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import express from 'express';

const mockClient = {
  getConfig: vi.fn().mockReturnValue({ workflowServiceAccount: 'svc-workflow' }),
  getSprints: vi.fn().mockResolvedValue({
    success: true,
    data: [{ id: 101, name: 'Sprint 101', state: 'closed', startDate: '', endDate: '' }],
  }),
};

vi.mock('../clients/jira-client', () => ({
  hasJiraClient: vi.fn(() => true),
  getJiraClient: vi.fn(() => mockClient),
}));

vi.mock('../kpi/us-completion-rate.kpi', () => ({
  calculateUSCompletionRate: vi.fn().mockResolvedValue({
    success: true,
    data: { completionRatePercent: 90 },
  }),
  getSprintHistory: vi.fn(),
}));

vi.mock('../kpi/mr-iterations.kpi', () => ({
  calculateMRIterations: vi.fn(),
  calculateSprintMRIterations: vi.fn().mockResolvedValue({
    success: true,
    data: { averageIterations: 1.3, totalReworkCount: 99 },
  }),
}));

vi.mock('../kpi/lead-cycle-time.kpi', () => ({
  calculateLeadCycleTime: vi.fn(),
  calculateSprintLeadCycleTime: vi.fn().mockResolvedValue({
    success: true,
    data: {
      leadTime: { averageHours: 22 },
      cycleDevTime: { averageHours: 77 },
    },
  }),
}));

vi.mock('../kpi/bugs-per-us.kpi', () => ({
  getBugsForIssue: vi.fn(),
  calculateSprintBugs: vi.fn().mockResolvedValue({
    success: true,
    data: { bugsPerUSRatio: 0.1 },
  }),
}));

vi.mock('../kpi/ia-comparison.kpi', () => ({
  calculateIAComparison: vi.fn(),
  calculateROIMetrics: vi.fn(),
  calculateIAUSDetails: vi.fn().mockResolvedValue({
    success: true,
    data: {
      periodLabel: 'Sprint 101',
      iaIssues: [
        { key: 'IA-1', cycleDevTimeHours: 9, cycleDevTimeDays: 1, reviewBackAndForthCount: 2 },
        { key: 'IA-2', cycleDevTimeHours: 18, cycleDevTimeDays: 2, reviewBackAndForthCount: null },
      ],
      nonIAIssues: [
        { key: 'H-1', cycleDevTimeHours: 27, cycleDevTimeDays: 3, reviewBackAndForthCount: 1 },
      ],
      iaHiddenCount: 1,
      nonIAHiddenCount: 0,
      iaTotalStories: 3,
      nonIATotalStories: 1,
    },
  }),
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

describe('GET /api/kpi/trend', () => {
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

  it('computes cycle/rework trend from visible IA+Human US only', async () => {
    const res = await fetch(`${baseUrl}/api/kpi/trend?boardId=20816&last=1`);
    expect(res.status).toBe(200);

    const json = (await res.json()) as Array<Record<string, unknown>>;
    expect(json).toHaveLength(1);

    const point = json[0] ?? {};

    // Average from visible rows only: (9 + 18 + 27) / 3 = 18
    expect(point.avgCycleDevTimeHours).toBe(18);

    // Sum from visible rows only: 2 + 1 = 3 (null excluded)
    expect(point.totalReworkCount).toBe(3);

    // Guard against fallback to legacy sprint aggregates mocked above
    expect(point.avgCycleDevTimeHours).not.toBe(77);
    expect(point.totalReworkCount).not.toBe(99);
  });
});
