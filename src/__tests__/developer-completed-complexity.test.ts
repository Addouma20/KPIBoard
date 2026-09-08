import { describe, expect, it, vi, beforeEach } from 'vitest';
import { calculateDeveloperCompletedComplexity } from '../kpi/developer-completed-complexity.kpi';
import { JiraClient } from '../clients/jira-client';
import type { JiraIssue } from '../types/jira.types';

function makeIssue(
  key: string,
  assignee: string | null,
  statusName = 'Done',
  storyPoints: number | null = 3,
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
      assignee: assignee ? { displayName: assignee, name: assignee, emailAddress: `${assignee}@test.com` } : null,
      created: '2026-01-01T09:00:00Z',
      resolutiondate: '2026-01-10T17:00:00Z',
      labels: [],
      components: [],
      issuelinks: [],
      subtasks: [],
      description: null,
      story_points: storyPoints,
    },
  };
}

const mockClient = {
  getSprintIssues: vi.fn(),
  getAIAgentIssues: vi.fn(),
} as unknown as JiraClient;

describe('calculateDeveloperCompletedComplexity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns an empty developers list when no displayed IA/Human issues exist', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('EPIC-1', 'Alice', 'Done', 5, 'Epic')],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers).toHaveLength(0);
    expect(result.data.totalCompletedStoryPoints).toBe(0);
    expect(result.data.totalEligibleIssueCount).toBe(0);
  });

  it('aggregates displayed IA and Human stories by assignee when status is Done', async () => {
    const iaStory = makeIssue('IA-1', 'Alice', 'Done', 5);
    const humanStory = makeIssue('H-1', 'Bob', 'Terminé', 3);

    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [iaStory, humanStory],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [iaStory] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers).toEqual([
      {
        displayName: 'Alice',
        displayedIssueCount: 1,
        eligibleIssueCount: 1,
        completedStoryPoints: 5,
        eligibleIssuesWithoutStoryPoints: 0,
      },
      {
        displayName: 'Bob',
        displayedIssueCount: 1,
        eligibleIssueCount: 1,
        completedStoryPoints: 3,
        eligibleIssuesWithoutStoryPoints: 0,
      },
    ]);
    expect(result.data.totalCompletedStoryPoints).toBe(8);
  });

  it('does not count displayed issues when their status is not eligible', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('US-1', 'Alice', 'In Progress', 8)],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers[0]).toMatchObject({
      displayedIssueCount: 1,
      eligibleIssueCount: 0,
      completedStoryPoints: 0,
      eligibleIssuesWithoutStoryPoints: 0,
    });
    expect(result.data.totalCompletedStoryPoints).toBe(0);
  });

  it('does not count Done or Ready issues that are not displayed by IA/Human detail cards', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('EPIC-1', 'Alice', 'Ready for deployment', 13, 'Epic')],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers).toHaveLength(0);
    expect(result.data.totalCompletedStoryPoints).toBe(0);
  });

  it('counts displayed Done bugs when they carry story points', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('BUG-1', 'Alice', 'Done', 2, 'Bug')],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers[0]).toMatchObject({
      displayedIssueCount: 1,
      eligibleIssueCount: 1,
      completedStoryPoints: 2,
    });
  });

  it('counts displayed Done User Story and Technical Story issue types', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [
        makeIssue('US-1', 'Alice', 'Done', 2, 'User Story'),
        makeIssue('TS-1', 'Alice', 'Done', 3, 'Technical Story'),
      ],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers[0]).toMatchObject({
      displayedIssueCount: 2,
      eligibleIssueCount: 2,
      completedStoryPoints: 5,
    });
  });

  it('does not count displayed Task issues in completed complexity totals', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('TASK-1', 'Alice', 'Done', 13, 'Task')],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers).toHaveLength(0);
    expect(result.data.totalCompletedStoryPoints).toBe(0);
  });

  it('reports displayed eligible bugs without story points as data quality warnings', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('BUG-1', 'Alice', 'Done', null, 'Bug')],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers[0]).toMatchObject({
      completedStoryPoints: 0,
      eligibleIssueCount: 1,
      eligibleIssuesWithoutStoryPoints: 1,
    });
    expect(result.data.totalEligibleIssuesWithoutStoryPoints).toBe(1);
  });

  it('accepts local Ready for delivery and deployment status variants without changing global statuses', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [
        makeIssue('US-1', 'Alice', 'Ready for deployment', 2),
        makeIssue('US-2', 'Alice', 'Ready to deployment', 3),
        makeIssue('US-3', 'Alice', 'Ready for deplyment', 5),
        makeIssue('US-4', 'Alice', 'Ready dor deplyment', 8),
        makeIssue('US-5', 'Alice', 'Ready for delivery', 13),
        makeIssue('US-6', 'Alice', 'Ready to delivery', 21),
        makeIssue('US-7', 'Alice', 'Ready for delevery', 34),
        makeIssue('US-8', 'Alice', 'Ready to deleavery', 55),
        makeIssue('US-9', 'Alice', 'Ready for test', 89),
      ],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers[0]).toMatchObject({
      displayedIssueCount: 9,
      eligibleIssueCount: 8,
      completedStoryPoints: 141,
    });
    expect(result.data.totalCompletedStoryPoints).toBe(141);
  });

  it('uses Non assigné for displayed eligible issues without assignee', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('US-1', null, 'Done', 3)],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers[0]?.displayName).toBe('Non assigné');
    expect(result.data.developers[0]?.completedStoryPoints).toBe(3);
  });

  it('sorts developers by completed points, then completed issue count, then name', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [
        makeIssue('US-1', 'Charlie', 'Done', 3),
        makeIssue('US-2', 'Alice', 'Done', 5),
        makeIssue('US-3', 'Bob', 'Done', 5),
        makeIssue('US-4', 'Bob', 'Done', 0),
      ],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({ success: true, data: [] });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.developers.map((dev) => dev.displayName)).toEqual(['Bob', 'Alice', 'Charlie']);
  });

  it('returns failure when getSprintIssues fails', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Jira error' },
    });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(false);
  });

  it('returns failure when getAIAgentIssues fails', async () => {
    (mockClient.getSprintIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: true,
      data: [makeIssue('US-1', 'Alice')],
    });
    (mockClient.getAIAgentIssues as ReturnType<typeof vi.fn>).mockResolvedValue({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Jira error' },
    });

    const result = await calculateDeveloperCompletedComplexity(mockClient, 42);

    expect(result.success).toBe(false);
  });
});