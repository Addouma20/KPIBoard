import { describe, expect, it, vi, beforeEach } from 'vitest';
import { calculateDeliveryReadiness } from '../kpi/delivery-readiness.kpi';
import { JiraClient } from '../clients/jira-client';
import type { JiraIssue } from '../types/jira.types';

function makeIssue(
  key: string,
  statusName: string,
  issueType = 'Story',
): JiraIssue {
  return {
    key,
    id: key,
    fields: {
      summary: `Issue ${key}`,
      status: { name: statusName, id: '1', statusCategory: { key: 'done', name: 'Done' } },
      issuetype: { name: issueType, id: issueType, subtask: issueType === 'Sub-task' },
      priority: { name: 'Medium', id: '3' },
      assignee: { displayName: 'Alice', name: 'alice', emailAddress: 'alice@test.com' },
      created: '2026-01-01T09:00:00Z',
      resolutiondate: '2026-01-10T17:00:00Z',
      labels: [],
      components: [],
      issuelinks: [],
      subtasks: [],
      description: null,
      story_points: 3,
    },
  };
}

const mockClient = {
  getSprintIssues: vi.fn(),
  getAIAgentIssues: vi.fn(),
} as unknown as JiraClient;

describe('calculateDeliveryReadiness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });
  });

  it('returns 0% with no issues', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeliveryReadiness(mockClient, { sprintId: 42 });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.totalCount).toBe(0);
    expect(result.data.readyCount).toBe(0);
    expect(result.data.readyPercentage).toBe(0);
  });

  it('counts Done and Ready for delivery/deployment statuses as ready, rest as remaining', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [
        makeIssue('US-1', 'Done'),
        makeIssue('US-2', 'Ready for delivery'),
        makeIssue('US-3', 'Ready to deployment'),
        makeIssue('BUG-1', 'Done', 'Bug'),
        makeIssue('US-4', 'In Progress'),
        makeIssue('US-5', 'In Review'),
      ],
    });

    const result = await calculateDeliveryReadiness(mockClient, { sprintId: 42 });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.totalCount).toBe(6);
    expect(result.data.readyCount).toBe(4);
    expect(result.data.restCount).toBe(2);
    expect(result.data.readyPercentage).toBeCloseTo(66.7, 1);
    expect(result.data.segments).toHaveLength(2);
    expect(result.data.segments[0].value).toBe(4);
    expect(result.data.segments[1].value).toBe(2);
  });

  it('excludes Sub-task and Epic issue types, consistent with US Dev IA/Humain cards', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [
        makeIssue('US-1', 'Done'),
        makeIssue('SUB-1', 'Done', 'Sub-task'),
        makeIssue('EPIC-1', 'Done', 'Epic'),
      ],
    });

    const result = await calculateDeliveryReadiness(mockClient, { sprintId: 42 });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.totalCount).toBe(1);
    expect(result.data.readyCount).toBe(1);
  });

  it('supports Kanban scope (projectKey/startDate/endDate)', async () => {
    const kanbanClient = {
      getKanbanIssues: vi.fn().mockResolvedValue({ success: true, data: [makeIssue('US-1', 'Done')] }),
      getAIAgentIssues: vi.fn().mockResolvedValue({ success: true, data: [] }),
    } as unknown as JiraClient;

    const result = await calculateDeliveryReadiness(kanbanClient, {
      projectKey: 'ORCH',
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.periodLabel).toBe('2026-01-01 → 2026-01-31');
    expect(result.data.totalCount).toBe(1);
    expect(result.data.readyCount).toBe(1);
    expect(result.data.readyPercentage).toBe(100);
  });
});
