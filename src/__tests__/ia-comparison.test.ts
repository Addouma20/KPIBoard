import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JiraIssue } from '../types/jira.types';
import { JiraClient } from '../clients/jira-client';
import * as kanbanKpi from '../kpi/kanban-kpi';
import * as leadCycleKpi from '../kpi/lead-cycle-time.kpi';
import {
  calculateIAComparison,
  calculateIAUSDetails,
  selectVisibleStoryIssuesByCycleDev,
} from '../kpi/ia-comparison.kpi';

function makeIssue(key: string, issueType = 'Story', storyPoints: number | null = 3): JiraIssue {
  return {
    key,
    id: key,
    fields: {
      summary: `Summary ${key}`,
      status: { name: 'Done', id: '1', statusCategory: { key: 'done', name: 'Done' } },
      issuetype: { name: issueType, id: issueType, subtask: issueType === 'Sub-task' },
      priority: { name: 'Medium', id: '3' },
      assignee: null,
      created: '2026-01-01T09:00:00Z',
      resolutiondate: '2026-01-02T09:00:00Z',
      labels: [],
      components: [],
      issuelinks: [],
      subtasks: [],
      description: null,
      story_points: storyPoints,
    },
    changelog: { histories: [] },
  };
}

function makeMockClient(): JiraClient {
  return {
    getKanbanIssues: vi.fn(),
    getSprintIssues: vi.fn(),
    getAIAgentIssues: vi.fn(),
  } as unknown as JiraClient;
}

describe('ia-comparison visible US filtering', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calculateIAUSDetails returns only visible stories and hidden counts', async () => {
    const mockClient = makeMockClient();
    const issues = [
      makeIssue('IA-1', 'Story', 5),
      makeIssue('IA-2', 'Story', null),
      makeIssue('H-1', 'Story', 8),
      makeIssue('BUG-1', 'Bug', 2),
    ];

    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: issues });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('IA-1', 'Story', 5), makeIssue('IA-2', 'Story', null), makeIssue('BUG-1', 'Bug', 2)],
    });

    vi.spyOn(leadCycleKpi, 'calculateLeadCycleTime').mockImplementation((_client, issueKey: string) => {
      if (issueKey === 'IA-1') {
        return Promise.resolve({
          success: true,
          data: { cycleDevTimeHours: 9, reviewBackAndForthCount: 1 },
        } as any);
      }
      if (issueKey === 'H-1') {
        return Promise.resolve({
          success: true,
          data: { cycleDevTimeHours: 18, reviewBackAndForthCount: 0 },
        } as any);
      }
      return Promise.resolve({
        success: true,
        data: { cycleDevTimeHours: null, reviewBackAndForthCount: null },
      } as any);
    });

    const result = await calculateIAUSDetails(mockClient, { sprintId: 77 });

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data.iaIssues.map((row) => row.key)).toEqual(['IA-1']);
    expect(result.data.nonIAIssues.map((row) => row.key)).toEqual(['H-1']);
    expect(result.data.iaDisplayIssues.map((row) => row.key)).toEqual(['IA-1', 'IA-2', 'BUG-1']);
    expect(result.data.nonIADisplayIssues.map((row) => row.key)).toEqual(['H-1']);
    expect(result.data.iaDisplayIssues.find((row) => row.key === 'IA-2')?.cycleDevTimeDays).toBeNull();
    expect(result.data.iaDisplayIssues.find((row) => row.key === 'IA-1')?.storyPoints).toBe(5);
    expect(result.data.iaDisplayIssues.find((row) => row.key === 'IA-2')?.storyPoints).toBeNull();
    expect(result.data.iaDisplayIssues.find((row) => row.key === 'BUG-1')?.storyPoints).toBe(2);
    expect(result.data.iaDisplayIssues.find((row) => row.key === 'BUG-1')?.issueType).toBe('Bug');
    expect(result.data.iaHiddenCount).toBe(1);
    expect(result.data.nonIAHiddenCount).toBe(0);
    expect(result.data.iaTotalStories).toBe(2);
    expect(result.data.nonIATotalStories).toBe(1);
  });

  it('selectVisibleStoryIssuesByCycleDev returns only stories with non-null Cycle Dev', async () => {
    const mockClient = makeMockClient();
    const issues = [
      makeIssue('IA-1', 'Story'),
      makeIssue('IA-2', 'Story'),
      makeIssue('BUG-1', 'Bug'),
    ];

    vi.spyOn(leadCycleKpi, 'calculateLeadCycleTime').mockImplementation((_client, issueKey: string) => {
      if (issueKey === 'IA-1') {
        return Promise.resolve({
          success: true,
          data: { cycleDevTimeHours: 9, reviewBackAndForthCount: 0 },
        } as any);
      }
      return Promise.resolve({
        success: true,
        data: { cycleDevTimeHours: null, reviewBackAndForthCount: null },
      } as any);
    });

    const visible = await selectVisibleStoryIssuesByCycleDev(mockClient, issues, true);
    expect(visible.map((issue) => issue.key)).toEqual(['IA-1']);
  });

  it('calculateIAComparison computes KPIs on the same visible subset only', async () => {
    const mockClient = makeMockClient();
    const issues = [
      makeIssue('IA-1', 'Story'),
      makeIssue('IA-2', 'Story'),
      makeIssue('H-1', 'Story'),
      makeIssue('BUG-1', 'Bug'),
    ];

    (mockClient.getKanbanIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: issues });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('IA-1', 'Story'), makeIssue('IA-2', 'Story'), makeIssue('BUG-1', 'Bug')],
    });

    vi.spyOn(leadCycleKpi, 'calculateLeadCycleTime').mockImplementation((_client, issueKey: string) => {
      if (issueKey === 'IA-1') {
        return Promise.resolve({ success: true, data: { cycleDevTimeHours: 9, reviewBackAndForthCount: 1 } } as any);
      }
      if (issueKey === 'H-1') {
        return Promise.resolve({ success: true, data: { cycleDevTimeHours: 18, reviewBackAndForthCount: 0 } } as any);
      }
      return Promise.resolve({ success: true, data: { cycleDevTimeHours: null, reviewBackAndForthCount: null } } as any);
    });

    const kanbanSpy = vi.spyOn(kanbanKpi, 'calculateKanbanAllKPIs').mockImplementation(
      (_jiraClient, _projectKey, _startDate, _endDate, preloadedIssues: JiraIssue[]) => {
        const total = preloadedIssues?.length ?? 0;
        return Promise.resolve({
          success: true,
          data: {
            periodLabel: 'p',
            startDate: '2026-01-01',
            endDate: '2026-01-31',
            exportDate: '2026-01-31T00:00:00.000Z',
            completionRate: { completionRatePercent: 100, totalUS: total },
            mrIterations: {
              averageIterations: 1,
              averageReworkCount: 0,
              totalReworkCount: 0,
              distribution: { oneIteration: total, twoIterations: 0, threeOrMore: 0, unavailable: 0 },
              firstTimeRightPercent: 100,
            },
            leadCycleTime: {
              leadTime: { averageHours: 10 },
              cycleDevTime: { averageHours: 9, sampleSize: total },
              pickupTime: { averageHours: 1 },
              devActiveTime: { averageHours: 9 },
            },
            bugs: { bugsPerUSRatio: 0 },
            errors: [],
          },
        } as any);
      },
    );

    const result = await calculateIAComparison(mockClient, {
      projectKey: 'PROJ',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });

    expect(result.success).toBe(true);
    if (!result.success) return;

    const calls = kanbanSpy.mock.calls;
    expect(calls).toHaveLength(2);

    const iaKeys = (calls[0]?.[4] as JiraIssue[]).map((issue) => issue.key);
    const nonIAKeys = (calls[1]?.[4] as JiraIssue[]).map((issue) => issue.key);

    expect(iaKeys).toEqual(['IA-1']);
    expect(nonIAKeys).toEqual(['H-1']);

    expect(result.data.ia.totalUS).toBe(1);
    expect(result.data.nonIA.totalUS).toBe(1);
    expect(result.data.ia.cycleDevUSCount).toBe(1);
    expect(result.data.nonIA.cycleDevUSCount).toBe(1);
    expect(result.data.ia.firstTimeRightPercent).toBe(0);
    expect(result.data.nonIA.firstTimeRightPercent).toBe(100);
    expect(result.data.ia.avgReworkCount).toBe(1);
    expect(result.data.nonIA.avgReworkCount).toBe(0);
    expect(result.data.ia.totalReworkCount).toBe(1);
    expect(result.data.nonIA.totalReworkCount).toBe(0);
    expect(result.data.ia.totalMRWithReviewData).toBe(1);
    expect(result.data.nonIA.totalMRWithReviewData).toBe(1);
    expect(result.data.dataQuality.totalIssues).toBe(2);
    expect(result.data.dataQuality.missingData).toBe(0);
    expect(result.data.dataQuality.confidence).toBe('low');
  });

  it('calculateIAComparison uses sprint scope when sprintId is provided', async () => {
    const mockClient = makeMockClient();
    const issues = [
      makeIssue('IA-1', 'Story'),
      makeIssue('H-1', 'Story'),
    ];

    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: issues });
    (mockClient.getKanbanIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('IA-1', 'Story')],
    });

    vi.spyOn(leadCycleKpi, 'calculateLeadCycleTime').mockResolvedValue({
      success: true,
      data: { cycleDevTimeHours: 9, reviewBackAndForthCount: 0 },
    } as any);

    vi.spyOn(kanbanKpi, 'calculateKanbanAllKPIs').mockImplementation(
      (_jiraClient, _projectKey, _startDate, _endDate, preloadedIssues: JiraIssue[]) => Promise.resolve({
        success: true,
        data: {
          periodLabel: 'p',
          startDate: '',
          endDate: '',
          exportDate: '2026-01-31T00:00:00.000Z',
          completionRate: { completionRatePercent: 100, totalUS: preloadedIssues.length },
          mrIterations: {
            averageIterations: 1,
            averageReworkCount: 0,
            totalReworkCount: 0,
            distribution: { oneIteration: preloadedIssues.length, twoIterations: 0, threeOrMore: 0, unavailable: 0 },
            firstTimeRightPercent: 100,
          },
          leadCycleTime: {
            leadTime: { averageHours: 10 },
            cycleDevTime: { averageHours: 9, sampleSize: preloadedIssues.length },
            pickupTime: { averageHours: 1 },
            devActiveTime: { averageHours: 9 },
          },
          bugs: { bugsPerUSRatio: 0 },
          errors: [],
        },
      } as any),
    );

    const result = await calculateIAComparison(mockClient, { sprintId: 77 });

    expect(result.success).toBe(true);
    expect(mockClient.getSprintIssues).toHaveBeenCalledWith(77);
    expect(mockClient.getKanbanIssues).not.toHaveBeenCalled();
  });
});
