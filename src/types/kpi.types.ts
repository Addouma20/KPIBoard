// KPI result types for all 4 EPICs

// --- EPIC-02: US Completion Rate ---

export interface USCompletionRateResult {
  sprintId: number;
  sprintName: string;
  totalUS: number;
  doneByWorkflow: number;
  doneManually: number;
  remaining: number;
  completionRatePercent: number;
  workflowRatePercent: number;
}

export interface SprintKPIPoint {
  sprintId: number;
  sprintName: string;
  endDate: string;
  completionRatePercent: number | null;
  workflowRatePercent: number | null;
  totalUS: number;
  doneUS: number;
}

// --- EPIC-03: MR Iterations ---

export interface ReviewTransition {
  from: string;
  to: string;
  date: string;
  author: string;
}

export interface MRIterationsResult {
  issueKey: string;
  iterationsCount: number | null;
  dataSource: 'custom_field' | 'status_transitions' | 'unavailable';
  reviewTransitions: ReviewTransition[];
}

export interface IterationDistribution {
  oneIteration: number;
  twoIterations: number;
  threeOrMore: number;
  unavailable: number;
}

export interface SprintMRIterationsResult {
  sprintId: number;
  sprintName: string;
  /** Nb moyen de passes de review (1 = bon du premier coup). Utilisé pour firstTimeRightPercent. */
  averageIterations: number | null;
  medianIterations: number | null;
  maxIterations: number | null;
  /** KPI 2 — Indice de Rework : nb moyen d'allers-retours par MR (0 = aucun rework). */
  averageReworkCount: number | null;
  /** Nombre total de retours (somme de tous les allers-retours détectés). */
  totalReworkCount: number | null;
  distribution: IterationDistribution;
  firstTimeRightPercent: number | null;
  issueDetails: MRIterationsResult[];
}

// --- EPIC-04: Lead / Cycle Time ---

export interface StatusPeriod {
  status: string;
  startDate: string;
  endDate: string | null;
  durationHours: number | null;
  isBusinessHours: boolean;
}

export interface CodeReviewDetail {
  reviewRound: number;
  startDate: string;
  endDate: string | null;
  durationHours: number | null;
  outcome: 'approved' | 'changes_requested' | 'in_progress';
}

export interface LeadCycleTimeResult {
  issueKey: string;
  summary: string;
  leadTimeHours: number | null;
  leadTimeBusinessDays: number | null;
  readyDate: string | null;
  doneDate: string | null;
  isWIP: boolean;
  /** Ticket to Merge: elapsed business hours from first In Progress → Done (Merged) */
  ticketToMergeHours: number | null;
  cycleTimeHours: number | null;
  cycleDevTimeHours: number | null;
  pickupTimeHours: number | null;
  devActiveTimeHours: number | null;
  inProgressDate: string | null;
  lastInProgressDate: string | null;
  /** Date when the developer assigned themselves the card (Assign-JiraIssueToMe). Used as start of CycleDevTime. */
  assignedToMeDate: string | null;
  reviewDate: string | null;
  aiCommentDate: string | null;
  activeTimeHours: number | null;
  waitTimeHours: number | null;
  codeReviewTimeHours: number | null;
  prOpenDate: string | null;
  prApprovedDate: string | null;
  codeReviewDetails: CodeReviewDetail[];
  /** Number of review back-and-forth cycles (In Review -> In Progress). null means no review activity. */
  reviewBackAndForthCount: number | null;
  statusHistory: StatusPeriod[];
  storyPoints: number | null;
}

export interface TimeStats {
  averageHours: number | null;
  medianHours: number | null;
  p85Hours: number | null;
  minHours: number | null;
  maxHours: number | null;
  sampleSize: number;
}

export interface SprintLeadCycleTimeResult {
  sprintId: number;
  sprintName: string;
  leadTime: TimeStats;
  /** Ticket to Merge: from first In Progress to Done/Merged */
  ticketToMerge: TimeStats;
  cycleTime: TimeStats;
  cycleDevTime: TimeStats;
  pickupTime: TimeStats;
  devActiveTime: TimeStats;
  codeReviewTime: TimeStats;
  issueDetails: LeadCycleTimeResult[];
  wipCount: number;
}

export interface LeadCycleTimeOptions {
  businessDaysOnly: boolean;
  businessHoursStart: number;
  businessHoursEnd: number;
  timezone: string;
  readyStatuses: string[];
  doneStatuses: string[];
  inProgressStatuses: string[];
  reviewStatuses: string[];
  blockedStatuses: string[];
  /** When true, CycleDevTime = BusinessHours(assignedToMeDate, firstAICommentDate).
   *  When false/undefined, CycleDevTime = BusinessHours(firstInProgressDate, firstInReviewDate). */
  isIA?: boolean;
}

// --- EPIC-05: Bugs per US ---

export type BugSeverity = 'blocker' | 'critical' | 'major' | 'minor';
export type BugStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface BugDetail {
  key: string;
  summary: string;
  severity: BugSeverity;
  status: BugStatus;
  createdDate: string;
  resolvedDate: string | null;
  linkedUSKey: string;
  linkMethod: 'issue_link' | 'text_reference' | 'same_sprint_component' | 'subtask';
  weightedScore: number;
}

export interface USBugResult {
  issueKey: string;
  summary: string;
  totalBugs: number;
  activeBugs: number;
  resolvedBugs: number;
  bugs: BugDetail[];
  weightedBugScore: number;
  bugsBySeverity: {
    blocker: number;
    critical: number;
    major: number;
    minor: number;
  };
}

export interface SprintBugsResult {
  sprintId: number;
  sprintName: string;
  totalBugs: number;
  totalActiveBugs: number;
  totalResolvedBugs: number;
  bugsPerUSRatio: number | null;
  activeBugsPerUSRatio: number | null;
  topBuggyUS: USBugResult[];
  severityDistribution: {
    blocker: number;
    critical: number;
    major: number;
    minor: number;
  };
  issueDetails: USBugResult[];
}

export interface BugSprintHistoryPoint {
  sprintId: number;
  sprintName: string;
  endDate: string;
  totalBugs: number;
  activeBugs: number;
  bugsPerUSRatio: number | null;
  weightedScore: number;
}

export interface BugTrend {
  history: BugSprintHistoryPoint[];
  trend: 'improving' | 'stable' | 'degrading' | 'insufficient_data';
  trendPercent: number | null;
}

// --- Dashboard aggregate ---

export interface SprintKPIDashboard {
  sprintId: number;
  sprintName: string;
  exportDate: string;
  completionRate: USCompletionRateResult;
  mrIterations: SprintMRIterationsResult;
  leadCycleTime: SprintLeadCycleTimeResult;
  bugs: SprintBugsResult;
}

export interface USTableRow {
  key: string;
  summary: string;
  status: string;
  leadTimeDays: number | null;
  mrIterations: number | null;
  bugsCount: number;
  activeBugsCount: number;
  qualityScore: number;
  jiraUrl: string;
}

// --- Developer Ranking ---

export interface DevStats {
  displayName: string;
  usCount: number;
  usDone: number;
  totalStoryPoints: number | null;
  avgLeadTimeHours: number | null;
  avgCycleDevTimeHours: number | null;
  avgMRIterations: number | null;
  totalBugs: number;
  bugsPerUS: number | null;
  score: number;
}

export interface SprintDevRankingResult {
  sprintId: number;
  sprintName: string;
  developers: DevStats[];
}

// --- Developer Completed Complexity ---

export interface DeveloperCompletedComplexityStats {
  displayName: string;
  displayedIssueCount: number;
  eligibleIssueCount: number;
  completedStoryPoints: number;
  eligibleIssuesWithoutStoryPoints: number;
}

export interface SprintDeveloperCompletedComplexityResult {
  sprintId: number;
  sprintName: string;
  totalCompletedStoryPoints: number;
  totalEligibleIssueCount: number;
  totalEligibleIssuesWithoutStoryPoints: number;
  developers: DeveloperCompletedComplexityStats[];
}

// --- US Status Distribution ---

export interface StatusCount {
  status: string;
  category: 'done' | 'in_progress' | 'review' | 'todo' | 'blocked' | 'cancelled' | 'other';
  count: number;
}

export interface StatusDistributionResult {
  periodLabel: string;
  totalUS: number;
  statuses: StatusCount[];
  byCategoryCount: {
    done: number;
    in_progress: number;
    review: number;
    todo: number;
    blocked: number;
    cancelled: number;
    other: number;
  };
}

// --- Kanban Trend (monthly) ---

export interface KanbanTrendPoint {
  monthLabel: string;
  startDate: string;
  endDate: string;
  completionRate: number | null;
  avgMRIterations: number | null;
  avgLeadTimeHours: number | null;
  avgCycleDevTimeHours: number | null;
  bugsPerUSRatio: number | null;
}

// --- First Time Right Rate ---

export interface FirstTimeRightResult {
  totalWithReview: number;
  approvedFirstTime: number;
  firstTimeRightPercent: number | null;
}

// --- Data Quality ---

export interface DataQuality {
  totalIssues: number;
  excludedOutliers: number;
  missingData: number;
  confidence: 'high' | 'medium' | 'low';
  warnings: string[];
}

// --- Insights ---

export type InsightSeverity = 'success' | 'info' | 'warning' | 'critical';

export interface Insight {
  id: string;
  severity: InsightSeverity;
  category: 'performance' | 'quality' | 'ai' | 'team' | 'trend';
  message: string;
  metric: string;
  value: number | null;
  delta: number | null;
}

// --- IA vs Non-IA Comparison ---

export interface IAComparisonMetrics {
  avgLeadTimeHours: number | null;
  avgCycleDevTimeHours: number | null;
  avgPickupTimeHours: number | null;
  avgDevActiveTimeHours: number | null;
  avgMRIterations: number | null;
  /** Indice de Rework : nb moyen d'allers-retours par MR (0 = premier coup). averageReworkCount from mr-iterations. */
  avgReworkCount: number | null;
  /** Nombre total de retours (allers-retours cumulés sur toutes les MRs). */
  totalReworkCount: number | null;
  /** Nombre de MR ayant des données de review disponibles (dénominateur réel de avgReworkCount). */
  totalMRWithReviewData: number | null;
  bugsPerUSRatio: number | null;
  firstTimeRightPercent: number | null;
  completionRatePercent: number | null;
  totalUS: number;
  /** Number of US that have a non-null cycleDevTimeHours (used to compute the average). */
  cycleDevUSCount: number | null;
  avgStoryPoints: number | null;
}

export interface IAComparisonResult {
  periodLabel: string;
  ia: IAComparisonMetrics;
  nonIA: IAComparisonMetrics;
  deltas: {
    leadTimeDeltaPercent: number | null;
    cycleDevTimeDeltaPercent: number | null;
    pickupTimeDeltaPercent: number | null;
    devActiveTimeDeltaPercent: number | null;
    mrIterationsDeltaPercent: number | null;
    bugsPerUSDeltaPercent: number | null;
    firstTimeRightDeltaPercent: number | null;
  };
  insights: Insight[];
  dataQuality: DataQuality;
}

// --- US Detail per profile (IA / Human) ---

export interface USDevDetailRow {
  key: string;
  summary: string;
  status: string;
  issueType: string;
  storyPoints: number | null;
  cycleDevTimeHours: number | null;
  cycleDevTimeDays: number | null;
  bugsCount: number;
  assignee: string;
  contributors: string[];
  /** Nombre d'allers-retours In Review → In Progress. null = jamais passé en review. */
  reviewBackAndForthCount: number | null;
}

export interface IAUSDetailResult {
  periodLabel: string;
  iaIssues: USDevDetailRow[];
  nonIAIssues: USDevDetailRow[];
  iaDisplayIssues: USDevDetailRow[];
  nonIADisplayIssues: USDevDetailRow[];
  iaHiddenCount: number;
  nonIAHiddenCount: number;
  iaTotalStories: number;
  nonIATotalStories: number;
}

// --- Delivery Readiness (camembert Done/Ready vs reste du sprint) ---

export interface DeliveryReadinessSegment {
  label: string;
  value: number;
  percentage: number;
  color: string;
}

export interface DeliveryReadinessResult {
  periodLabel: string;
  totalCount: number;
  readyCount: number;
  restCount: number;
  readyPercentage: number;
  segments: DeliveryReadinessSegment[];
}

// --- Management ROI ---

export interface ROIMetrics {
  periodLabel: string;
  totalUS: number;
  iaUS: number;
  nonIAUS: number;
  iaAdoptionPercent: number;
  estimatedDaysSaved: number | null;
  avgCycleDevReductionPercent: number | null;
  avgLeadTimeReductionPercent: number | null;
  iaFirstTimeRightPercent: number | null;
  nonIAFirstTimeRightPercent: number | null;
}
