import { JiraClient } from '../clients/jira-client';
import { isDoneStatus } from '../config/workflow-statuses.config';
import { selectIAUSDisplayIssues } from './ia-comparison.kpi';
import type { DeveloperCompletedComplexityStats, SprintDeveloperCompletedComplexityResult } from '../types/kpi.types';
import type { Result } from '../types/result.types';
import { success } from '../types/result.types';

interface DeveloperCompletedComplexityAccumulator {
  displayName: string;
  displayedIssueCount: number;
  eligibleIssueCount: number;
  completedStoryPoints: number;
  eligibleIssuesWithoutStoryPoints: number;
}

const COMPLETED_COMPLEXITY_STATUSES = new Set([
  'ready for delivery',
  'ready to delivery',
  'ready for deployment',
  'ready to deployment',
  'ready for deplyment',
  'ready dor deplyment',
  'ready for delevery',
  'ready to deleavery',
]);

const COMPLETED_COMPLEXITY_ISSUE_TYPES = new Set([
  'story',
  'user story',
  'technical story',
  'bug',
  'bogue',
]);

export function isCompletedComplexityStatus(statusName: string): boolean {
  const normalizedStatus = statusName.trim().toLowerCase();
  return isDoneStatus(normalizedStatus) || COMPLETED_COMPLEXITY_STATUSES.has(normalizedStatus);
}

function isCompletedComplexityIssueType(issueTypeName: string): boolean {
  return COMPLETED_COMPLEXITY_ISSUE_TYPES.has(issueTypeName.trim().toLowerCase());
}

function toStats(accumulator: DeveloperCompletedComplexityAccumulator): DeveloperCompletedComplexityStats {
  return {
    displayName: accumulator.displayName,
    displayedIssueCount: accumulator.displayedIssueCount,
    eligibleIssueCount: accumulator.eligibleIssueCount,
    completedStoryPoints: Math.round(accumulator.completedStoryPoints * 10) / 10,
    eligibleIssuesWithoutStoryPoints: accumulator.eligibleIssuesWithoutStoryPoints,
  };
}

export async function calculateDeveloperCompletedComplexity(
  jiraClient: JiraClient,
  sprintId: number,
): Promise<Result<SprintDeveloperCompletedComplexityResult>> {
  const displayedIssuesResult = await selectIAUSDisplayIssues(jiraClient, { sprintId });
  if (!displayedIssuesResult.success) return displayedIssuesResult;

  const devMap = new Map<string, DeveloperCompletedComplexityAccumulator>();

  for (const issue of displayedIssuesResult.data) {
    if (!isCompletedComplexityIssueType(issue.fields.issuetype.name)) {
      continue;
    }

    const displayName = issue.fields.assignee?.displayName ?? 'Non assigné';
    if (!devMap.has(displayName)) {
      devMap.set(displayName, {
        displayName,
        displayedIssueCount: 0,
        eligibleIssueCount: 0,
        completedStoryPoints: 0,
        eligibleIssuesWithoutStoryPoints: 0,
      });
    }

    const accumulator = devMap.get(displayName)!;
    accumulator.displayedIssueCount++;

    if (!isCompletedComplexityStatus(issue.fields.status.name)) {
      continue;
    }

    accumulator.eligibleIssueCount++;
    const storyPoints = issue.fields.story_points;
    if (typeof storyPoints === 'number' && Number.isFinite(storyPoints)) {
      accumulator.completedStoryPoints += storyPoints;
    } else {
      accumulator.eligibleIssuesWithoutStoryPoints++;
    }
  }

  const developers = [...devMap.values()]
    .map(toStats)
    .sort((left, right) => {
      if (right.completedStoryPoints !== left.completedStoryPoints) {
        return right.completedStoryPoints - left.completedStoryPoints;
      }
      if (right.eligibleIssueCount !== left.eligibleIssueCount) {
        return right.eligibleIssueCount - left.eligibleIssueCount;
      }
      return left.displayName.localeCompare(right.displayName, 'fr');
    });

  return success({
    sprintId,
    sprintName: `Sprint ${sprintId}`,
    totalCompletedStoryPoints: Math.round(developers.reduce((sum, dev) => sum + dev.completedStoryPoints, 0) * 10) / 10,
    totalEligibleIssueCount: developers.reduce((sum, dev) => sum + dev.eligibleIssueCount, 0),
    totalEligibleIssuesWithoutStoryPoints: developers.reduce((sum, dev) => sum + dev.eligibleIssuesWithoutStoryPoints, 0),
    developers,
  });
}