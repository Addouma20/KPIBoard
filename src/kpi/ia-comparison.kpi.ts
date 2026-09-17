/**
 * QW5: IA vs Non-IA comparison
 * MT4: Management ROI view
 */
import { JiraClient } from '../clients/jira-client';
import { isUserStory } from '../types/jira.types';
import { calculateKanbanAllKPIs } from './kanban-kpi';
import { calculateLeadCycleTime, DEFAULT_OPTIONS } from './lead-cycle-time.kpi';
import { generateAllInsights } from './insights';
import { assessDataQuality } from '../utils/data-quality';
import type {
  IAComparisonResult,
  IAComparisonMetrics,
  IAUSDetailResult,
  USDevDetailRow,
  ROIMetrics,
  Insight,
} from '../types/kpi.types';
import type { JiraIssue } from '../types/jira.types';
import type { Result } from '../types/result.types';
import { success } from '../types/result.types';

interface VisibleProfileSelection {
  visibleDetails: USDevDetailRow[];
  visibleStoryIssues: JiraIssue[];
  hiddenCount: number;
  totalStories: number;
}

export type IAComparisonScope =
  | { sprintId: number }
  | { projectKey: string; startDate: string; endDate: string };

function buildMetrics(
  data: Awaited<ReturnType<typeof calculateKanbanAllKPIs>> extends Result<infer T> ? T : never,
): IAComparisonMetrics {
  const lr = data.leadCycleTime;
  const mr = data.mrIterations;
  const bugs = data.bugs;
  const cr = data.completionRate;

  return {
    avgLeadTimeHours: lr?.leadTime.averageHours ?? null,
    avgCycleDevTimeHours: lr?.cycleDevTime.averageHours ?? null,
    avgPickupTimeHours: lr?.pickupTime?.averageHours ?? null,
    avgDevActiveTimeHours: lr?.devActiveTime?.averageHours ?? null,
    avgMRIterations: mr?.averageIterations ?? null,
    avgReworkCount: mr?.averageReworkCount ?? null,
    totalReworkCount: mr?.totalReworkCount ?? null,
    totalMRWithReviewData: mr
      ? mr.distribution.oneIteration + mr.distribution.twoIterations + mr.distribution.threeOrMore
      : null,
    bugsPerUSRatio: bugs?.bugsPerUSRatio ?? null,
    firstTimeRightPercent: mr?.firstTimeRightPercent ?? null,
    completionRatePercent: cr?.completionRatePercent ?? null,
    totalUS: cr?.totalUS ?? 0,
    cycleDevUSCount: lr?.cycleDevTime.sampleSize ?? null,
    avgStoryPoints: null, // Available when story_points custom field is configured
  };
}

interface DerivedReviewMetrics {
  firstTimeRightPercent: number | null;
  avgReworkCount: number | null;
  totalReworkCount: number | null;
  totalMRWithReviewData: number | null;
  avgMRIterations: number | null;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function buildReviewMetricsFromVisibleDetails(details: USDevDetailRow[]): DerivedReviewMetrics {
  const reviewValues = details
    .map((row) => row.reviewBackAndForthCount)
    .filter((value): value is number => value !== null);

  const totalMRWithReviewData = reviewValues.length;
  if (totalMRWithReviewData === 0) {
    return {
      firstTimeRightPercent: null,
      avgReworkCount: null,
      totalReworkCount: null,
      totalMRWithReviewData,
      avgMRIterations: null,
    };
  }

  const firstTimeRightCount = reviewValues.filter((value) => value === 0).length;
  const totalReworkCount = reviewValues.reduce((sum, value) => sum + value, 0);
  const avgReworkCount = round1(totalReworkCount / totalMRWithReviewData);

  return {
    firstTimeRightPercent: round1((firstTimeRightCount / totalMRWithReviewData) * 100),
    avgReworkCount,
    totalReworkCount,
    totalMRWithReviewData,
    avgMRIterations: round1(avgReworkCount + 1),
  };
}

function deltaPercent(a: number | null, b: number | null): number | null {
  if (a === null || b === null || b === 0) return null;
  return Math.round(((a - b) / b) * 1000) / 10;
}

function splitByAIIssueKeys(allIssues: JiraIssue[], aiIssueKeys: Set<string>): { iaIssues: JiraIssue[]; nonIAIssues: JiraIssue[] } {
  return {
    iaIssues: allIssues.filter((i) => aiIssueKeys.has(i.key)),
    nonIAIssues: allIssues.filter((i) => !aiIssueKeys.has(i.key)),
  };
}

function extractContributors(issue: JiraIssue): string[] {
  const authors = new Set<string>();
  if (issue.changelog?.histories) {
    for (const h of issue.changelog.histories) {
      const hasStatusChange = h.items.some((i) => i.field === 'status');
      if (hasStatusChange) {
        authors.add(h.author.displayName);
      }
    }
  }
  if (issue.fields.assignee) {
    authors.add(issue.fields.assignee.displayName);
  }
  return [...authors];
}

function isBugTypeName(typeName: string): boolean {
  const lower = typeName.toLowerCase();
  return lower === 'bug' || lower === 'bogue';
}

function isDisplayedDetailIssue(issue: JiraIssue): boolean {
  return isUserStory(issue) || isBugTypeName(issue.fields.issuetype.name);
}

function countLocalBugsForStory(issue: JiraIssue): number {
  const bugKeys = new Set<string>();

  for (const link of issue.fields.issuelinks) {
    const linked = link.inwardIssue ?? link.outwardIssue;
    if (linked && isBugTypeName(linked.fields.issuetype.name)) {
      bugKeys.add(linked.key);
    }
  }

  for (const subtask of issue.fields.subtasks) {
    if (isBugTypeName(subtask.fields.issuetype.name)) {
      bugKeys.add(subtask.key);
    }
  }

  return bugKeys.size;
}

function buildUSDetailRow(
  issue: JiraIssue,
  cycleDevTimeHours: number | null,
  reviewBackAndForthCount: number | null,
  bugsCount: number,
): USDevDetailRow {
  return {
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status.name,
    issueType: issue.fields.issuetype.name,
    storyPoints: issue.fields.story_points,
    cycleDevTimeHours,
    cycleDevTimeDays: cycleDevTimeHours !== null ? Math.round((cycleDevTimeHours / 9) * 10) / 10 : null,
    bugsCount,
    assignee: issue.fields.assignee?.displayName ?? 'Non assigné',
    contributors: extractContributors(issue),
    reviewBackAndForthCount,
  };
}

async function buildUSDetails(
  jiraClient: JiraClient,
  storyIssues: JiraIssue[],
  isIA: boolean,
): Promise<USDevDetailRow[]> {
  const details = await Promise.all(
    storyIssues.map(async (issue) => {
      const leadResult = await calculateLeadCycleTime(jiraClient, issue.key, { ...DEFAULT_OPTIONS, isIA });
      const cycleDevTimeHours = leadResult.success ? leadResult.data.cycleDevTimeHours : null;
      const reviewBackAndForthCount = leadResult.success ? leadResult.data.reviewBackAndForthCount : null;
      const bugsCount = countLocalBugsForStory(issue);
      return buildUSDetailRow(issue, cycleDevTimeHours, reviewBackAndForthCount, bugsCount);
    }),
  );

  return details;
}

function buildBugDetailRow(issue: JiraIssue): USDevDetailRow {
  return {
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status.name,
    issueType: issue.fields.issuetype.name,
    storyPoints: issue.fields.story_points,
    cycleDevTimeHours: null,
    cycleDevTimeDays: null,
    bugsCount: 0,
    assignee: issue.fields.assignee?.displayName ?? 'Non assigné',
    contributors: extractContributors(issue),
    reviewBackAndForthCount: null,
  };
}

async function buildDisplayProfileDetails(
  jiraClient: JiraClient,
  issues: JiraIssue[],
  isIA: boolean,
): Promise<USDevDetailRow[]> {
  const storyIssues = issues.filter(isUserStory);
  const bugIssues = issues.filter((issue) => isBugTypeName(issue.fields.issuetype.name));
  const [storyDetails, bugDetails] = await Promise.all([
    buildUSDetails(jiraClient, storyIssues, isIA),
    Promise.resolve(bugIssues.map(buildBugDetailRow)),
  ]);

  return [...storyDetails, ...bugDetails];
}

async function buildVisibleProfileSelection(
  jiraClient: JiraClient,
  issues: JiraIssue[],
  isIA: boolean,
): Promise<VisibleProfileSelection> {
  const storyIssues = issues.filter(isUserStory);
  const details = await buildUSDetails(jiraClient, storyIssues, isIA);
  const visibleDetails = details.filter((row) => row.cycleDevTimeDays !== null);
  const visibleKeys = new Set(visibleDetails.map((row) => row.key));
  const visibleStoryIssues = storyIssues.filter((issue) => visibleKeys.has(issue.key));

  return {
    visibleDetails,
    visibleStoryIssues,
    hiddenCount: storyIssues.length - visibleDetails.length,
    totalStories: storyIssues.length,
  };
}

/**
 * Returns only stories for which Cycle Dev can be computed.
 * Keep this aligned with the US detail card visibility logic.
 */
export async function selectVisibleStoryIssuesByCycleDev(
  jiraClient: JiraClient,
  issues: JiraIssue[],
  isIA: boolean,
): Promise<JiraIssue[]> {
  const selection = await buildVisibleProfileSelection(jiraClient, issues, isIA);
  return selection.visibleStoryIssues;
}

export async function selectIAUSDisplayIssues(
  jiraClient: JiraClient,
  scope: IAComparisonScope,
): Promise<Result<JiraIssue[]>> {
  let allIssues: JiraIssue[];

  if ('sprintId' in scope) {
    const allIssuesResult = await jiraClient.getSprintIssues(scope.sprintId);
    if (!allIssuesResult.success) return allIssuesResult;
    allIssues = allIssuesResult.data;
  } else {
    const allIssuesResult = await jiraClient.getKanbanIssues(scope.projectKey, scope.startDate, scope.endDate);
    if (!allIssuesResult.success) return allIssuesResult;
    allIssues = allIssuesResult.data;
  }

  const aiIssuesResult = await jiraClient.getAIAgentIssues(
    'sprintId' in scope
      ? { sprintId: scope.sprintId }
      : { projectKey: scope.projectKey, startDate: scope.startDate, endDate: scope.endDate },
  );
  if (!aiIssuesResult.success) return aiIssuesResult;

  const aiIssueKeys = new Set(aiIssuesResult.data.map((issue) => issue.key));
  const { iaIssues, nonIAIssues } = splitByAIIssueKeys(allIssues, aiIssueKeys);

  return success([...iaIssues, ...nonIAIssues].filter(isDisplayedDetailIssue));
}

export async function calculateIAComparison(
  jiraClient: JiraClient,
  scope: IAComparisonScope,
): Promise<Result<IAComparisonResult>> {
  let allIssues: JiraIssue[];
  let periodLabel: string;

  if ('sprintId' in scope) {
    const allIssuesResult = await jiraClient.getSprintIssues(scope.sprintId);
    if (!allIssuesResult.success) return allIssuesResult;
    allIssues = allIssuesResult.data;
    periodLabel = `Sprint ${scope.sprintId}`;
  } else {
    const allIssuesResult = await jiraClient.getKanbanIssues(scope.projectKey, scope.startDate, scope.endDate);
    if (!allIssuesResult.success) return allIssuesResult;
    allIssues = allIssuesResult.data;
    periodLabel = `${scope.startDate} → ${scope.endDate}`;
  }

  const aiIssuesResult = await jiraClient.getAIAgentIssues(
    'sprintId' in scope
      ? { sprintId: scope.sprintId }
      : { projectKey: scope.projectKey, startDate: scope.startDate, endDate: scope.endDate },
  );
  if (!aiIssuesResult.success) return aiIssuesResult;
  const aiIssueKeys = new Set(aiIssuesResult.data.map((i) => i.key));

  const { iaIssues, nonIAIssues } = splitByAIIssueKeys(allIssues, aiIssueKeys);

  // Canonical subset: exactly the same visible US rows as cards US Dev IA/Humain.
  const [iaVisible, nonIAVisible] = await Promise.all([
    buildVisibleProfileSelection(jiraClient, iaIssues, true),
    buildVisibleProfileSelection(jiraClient, nonIAIssues, false),
  ]);

  const [iaResult, nonIAResult] = await Promise.all([
    calculateKanbanAllKPIs(
      jiraClient,
      'projectKey' in scope ? scope.projectKey : '',
      'startDate' in scope ? scope.startDate : '',
      'endDate' in scope ? scope.endDate : '',
      iaVisible.visibleStoryIssues,
      `${periodLabel} — IA`,
      true,
    ),
    calculateKanbanAllKPIs(
      jiraClient,
      'projectKey' in scope ? scope.projectKey : '',
      'startDate' in scope ? scope.startDate : '',
      'endDate' in scope ? scope.endDate : '',
      nonIAVisible.visibleStoryIssues,
      `${periodLabel} — Non-IA`,
      false,
    ),
  ]);

  if (!iaResult.success) return iaResult;
  if (!nonIAResult.success) return nonIAResult;

  const ia = buildMetrics(iaResult.data);
  const nonIA = buildMetrics(nonIAResult.data);
  const iaReviewMetrics = buildReviewMetricsFromVisibleDetails(iaVisible.visibleDetails);
  const nonIAReviewMetrics = buildReviewMetricsFromVisibleDetails(nonIAVisible.visibleDetails);

  // Keep KPI 1/2 aligned with the same review source used by the US detail table.
  ia.firstTimeRightPercent = iaReviewMetrics.firstTimeRightPercent;
  ia.avgReworkCount = iaReviewMetrics.avgReworkCount;
  ia.totalReworkCount = iaReviewMetrics.totalReworkCount;
  ia.totalMRWithReviewData = iaReviewMetrics.totalMRWithReviewData;
  ia.avgMRIterations = iaReviewMetrics.avgMRIterations;

  nonIA.firstTimeRightPercent = nonIAReviewMetrics.firstTimeRightPercent;
  nonIA.avgReworkCount = nonIAReviewMetrics.avgReworkCount;
  nonIA.totalReworkCount = nonIAReviewMetrics.totalReworkCount;
  nonIA.totalMRWithReviewData = nonIAReviewMetrics.totalMRWithReviewData;
  nonIA.avgMRIterations = nonIAReviewMetrics.avgMRIterations;

  // Hard align profile counts with visible card rows.
  ia.totalUS = iaVisible.visibleDetails.length;
  ia.cycleDevUSCount = iaVisible.visibleDetails.length;
  nonIA.totalUS = nonIAVisible.visibleDetails.length;
  nonIA.cycleDevUSCount = nonIAVisible.visibleDetails.length;

  const deltas = {
    leadTimeDeltaPercent: deltaPercent(ia.avgLeadTimeHours, nonIA.avgLeadTimeHours),
    cycleDevTimeDeltaPercent: deltaPercent(ia.avgCycleDevTimeHours, nonIA.avgCycleDevTimeHours),
    pickupTimeDeltaPercent: deltaPercent(ia.avgPickupTimeHours, nonIA.avgPickupTimeHours),
    devActiveTimeDeltaPercent: deltaPercent(ia.avgDevActiveTimeHours, nonIA.avgDevActiveTimeHours),
    mrIterationsDeltaPercent: deltaPercent(ia.avgMRIterations, nonIA.avgMRIterations),
    bugsPerUSDeltaPercent: deltaPercent(ia.bugsPerUSRatio, nonIA.bugsPerUSRatio),
    firstTimeRightDeltaPercent: deltaPercent(ia.firstTimeRightPercent, nonIA.firstTimeRightPercent),
  };

  const insights: Insight[] = [];
  if (deltas.cycleDevTimeDeltaPercent !== null && deltas.cycleDevTimeDeltaPercent < -10) {
    insights.push({
      id: 'ia-cycle-faster', severity: 'success', category: 'ai',
      message: `Les US assistées par IA ont un Cycle Dev ${Math.abs(deltas.cycleDevTimeDeltaPercent)}% plus rapide.`,
      metric: 'cycleDevTimeDelta', value: deltas.cycleDevTimeDeltaPercent, delta: deltas.cycleDevTimeDeltaPercent,
    });
  }
  if (deltas.mrIterationsDeltaPercent !== null && deltas.mrIterationsDeltaPercent < -10) {
    insights.push({
      id: 'ia-mr-better', severity: 'success', category: 'ai',
      message: `Les US assistées par IA nécessitent ${Math.abs(deltas.mrIterationsDeltaPercent)}% moins d'itérations MR.`,
      metric: 'mrIterationsDelta', value: deltas.mrIterationsDeltaPercent, delta: deltas.mrIterationsDeltaPercent,
    });
  }
  if (deltas.bugsPerUSDeltaPercent !== null && deltas.bugsPerUSDeltaPercent > 20) {
    insights.push({
      id: 'ia-bugs-more', severity: 'warning', category: 'ai',
      message: `Les US assistées par IA génèrent ${deltas.bugsPerUSDeltaPercent}% plus de bugs — qualité à surveiller.`,
      metric: 'bugsPerUSDelta', value: deltas.bugsPerUSDeltaPercent, delta: deltas.bugsPerUSDeltaPercent,
    });
  }

  const visibleStories = iaVisible.visibleDetails.length + nonIAVisible.visibleDetails.length;
  const dataQuality = assessDataQuality(visibleStories, 0, 0);

  return success({
    periodLabel,
    ia,
    nonIA,
    deltas,
    insights,
    dataQuality,
  });
}

export async function calculateROIMetrics(
  jiraClient: JiraClient,
  projectKey: string,
  startDate: string,
  endDate: string,
): Promise<Result<ROIMetrics>> {
  const compResult = await calculateIAComparison(jiraClient, { projectKey, startDate, endDate });
  if (!compResult.success) return compResult;

  const { ia, nonIA, periodLabel } = compResult.data;
  const totalUS = ia.totalUS + nonIA.totalUS;
  const iaAdoptionPercent = totalUS > 0 ? Math.round((ia.totalUS / totalUS) * 1000) / 10 : 0;

  let estimatedDaysSaved: number | null = null;
  if (ia.avgCycleDevTimeHours !== null && nonIA.avgCycleDevTimeHours !== null && ia.totalUS > 0) {
    const hoursSavedPerUS = nonIA.avgCycleDevTimeHours - ia.avgCycleDevTimeHours;
    if (hoursSavedPerUS > 0) {
      estimatedDaysSaved = Math.round((hoursSavedPerUS * ia.totalUS) / 9 * 10) / 10;
    }
  }

  const avgCycleDevReductionPercent = compResult.data.deltas.cycleDevTimeDeltaPercent !== null
    ? -compResult.data.deltas.cycleDevTimeDeltaPercent
    : null;
  const avgLeadTimeReductionPercent = compResult.data.deltas.leadTimeDeltaPercent !== null
    ? -compResult.data.deltas.leadTimeDeltaPercent
    : null;

  return success({
    periodLabel,
    totalUS,
    iaUS: ia.totalUS,
    nonIAUS: nonIA.totalUS,
    iaAdoptionPercent,
    estimatedDaysSaved,
    avgCycleDevReductionPercent: avgCycleDevReductionPercent !== null ? Math.round(avgCycleDevReductionPercent * 10) / 10 : null,
    avgLeadTimeReductionPercent: avgLeadTimeReductionPercent !== null ? Math.round(avgLeadTimeReductionPercent * 10) / 10 : null,
    iaFirstTimeRightPercent: ia.firstTimeRightPercent,
    nonIAFirstTimeRightPercent: nonIA.firstTimeRightPercent,
  });
}

export async function calculateIAUSDetails(
  jiraClient: JiraClient,
  scope: { sprintId: number } | { projectKey: string; startDate: string; endDate: string },
): Promise<Result<IAUSDetailResult>> {
  let allIssues: JiraIssue[];
  let periodLabel: string;

  if ('sprintId' in scope) {
    const result = await jiraClient.getSprintIssues(scope.sprintId);
    if (!result.success) return result;
    allIssues = result.data;
    periodLabel = `Sprint ${scope.sprintId}`;
  } else {
    const result = await jiraClient.getKanbanIssues(scope.projectKey, scope.startDate, scope.endDate);
    if (!result.success) return result;
    allIssues = result.data;
    periodLabel = `${scope.startDate} → ${scope.endDate}`;
  }

  const aiIssuesResult = await jiraClient.getAIAgentIssues(
    'sprintId' in scope
      ? { sprintId: scope.sprintId }
      : { projectKey: scope.projectKey, startDate: scope.startDate, endDate: scope.endDate },
  );
  if (!aiIssuesResult.success) return aiIssuesResult;
  const aiIssueKeys = new Set(aiIssuesResult.data.map((i) => i.key));

  const { iaIssues, nonIAIssues } = splitByAIIssueKeys(allIssues, aiIssueKeys);

  const [iaVisible, nonIAVisible, iaDisplayIssues, nonIADisplayIssues] = await Promise.all([
    buildVisibleProfileSelection(jiraClient, iaIssues, true),
    buildVisibleProfileSelection(jiraClient, nonIAIssues, false),
    buildDisplayProfileDetails(jiraClient, iaIssues, true),
    buildDisplayProfileDetails(jiraClient, nonIAIssues, false),
  ]);

  return success({
    periodLabel,
    iaIssues: iaVisible.visibleDetails,
    nonIAIssues: nonIAVisible.visibleDetails,
    iaDisplayIssues,
    nonIADisplayIssues,
    iaHiddenCount: iaVisible.hiddenCount,
    nonIAHiddenCount: nonIAVisible.hiddenCount,
    iaTotalStories: iaVisible.totalStories,
    nonIATotalStories: nonIAVisible.totalStories,
  });
}
