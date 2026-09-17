import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JiraClient } from '../clients/jira-client';
import type { JiraConfig } from '../config/jira.config';
import type { JiraIssue } from '../types/jira.types';

const axiosMocks = vi.hoisted(() => ({
  create: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('axios', () => ({
  default: {
    create: axiosMocks.create,
  },
  AxiosError: class MockAxiosError extends Error {},
}));

function makeConfig(overrides: Partial<JiraConfig> = {}): JiraConfig {
  return {
    baseUrl: 'https://jira.example.test',
    email: 'user@example.test',
    token: 'token',
    projectKey: 'TEST',
    cacheTtlSeconds: 300,
    workflowServiceAccount: 'workflow-bot',
    iterationsCustomField: 'customfield_10020',
    ...overrides,
  };
}

function makeIssue(fields: Record<string, unknown> = {}): JiraIssue {
  return {
    id: '10000',
    key: 'TEST-1',
    fields: {
      summary: 'Story',
      status: { id: '1', name: 'Done', statusCategory: { key: 'done', name: 'Done' } },
      issuetype: { id: '10001', name: 'Story', subtask: false },
      priority: { id: '3', name: 'Medium' },
      assignee: null,
      created: '2026-09-08T09:00:00.000Z',
      resolutiondate: null,
      labels: [],
      components: [],
      issuelinks: [],
      subtasks: [],
      description: null,
      story_points: null,
      ...fields,
    },
  };
}

describe('JiraClient Story Points field mapping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axiosMocks.create.mockReturnValue({
      get: axiosMocks.get,
      post: axiosMocks.post,
    });
  });

  it('discovers Story Points field and normalizes it on fetched issues', async () => {
    axiosMocks.get.mockResolvedValueOnce({
      data: [
        { id: 'customfield_11111', name: 'Unrelated Number', schema: { type: 'number' } },
        { id: 'customfield_12345', name: 'Story Points', schema: { type: 'number' } },
      ],
    });
    axiosMocks.post.mockResolvedValueOnce({
      data: {
        total: 1,
        issues: [makeIssue({ customfield_12345: 8 })],
      },
    });

    const client = new JiraClient(makeConfig());
    const result = await client.getSprintIssues(42);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(axiosMocks.get).toHaveBeenCalledWith('/rest/api/2/field');
    expect(axiosMocks.post).toHaveBeenCalledWith('/rest/api/2/search', expect.objectContaining({
      fields: expect.arrayContaining(['customfield_12345']),
    }));
    expect(axiosMocks.post).toHaveBeenCalledWith('/rest/api/2/search', expect.objectContaining({
      fields: expect.not.arrayContaining(['customfield_10016']),
    }));
    expect(result.data[0]!.fields.story_points).toBe(8);
  });

  it('uses the configured Story Points field without discovery', async () => {
    axiosMocks.post.mockResolvedValueOnce({
      data: {
        total: 1,
        issues: [makeIssue({ customfield_15555: '5' })],
      },
    });

    const client = new JiraClient(makeConfig({ storyPointsCustomField: 'customfield_15555' }));
    const result = await client.getSprintIssues(42);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(axiosMocks.get).not.toHaveBeenCalled();
    expect(axiosMocks.post).toHaveBeenCalledWith('/rest/api/2/search', expect.objectContaining({
      fields: expect.arrayContaining(['customfield_15555']),
    }));
    expect(result.data[0]!.fields.story_points).toBe(5);
  });

  it('fetches issues without Story Points field when discovery fails', async () => {
    axiosMocks.get.mockRejectedValueOnce(new Error('field discovery unavailable'));
    axiosMocks.post.mockResolvedValueOnce({
      data: {
        total: 1,
        issues: [makeIssue()],
      },
    });

    const client = new JiraClient(makeConfig());
    const result = await client.getSprintIssues(42);

    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(axiosMocks.post).toHaveBeenCalledWith('/rest/api/2/search', expect.objectContaining({
      fields: expect.not.arrayContaining(['customfield_10016']),
    }));
    expect(result.data[0]!.fields.story_points).toBeNull();
  });
});