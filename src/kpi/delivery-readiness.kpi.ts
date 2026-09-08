/**
 * Delivery Readiness: % de US/Bug/US technique en Done ou Prêt pour livraison/déploiement
 * vs le reste du sprint. Basé sur exactement le même jeu d'issues que les sections
 * "US Dev IA Workflow" et "US Dev Humain/IA GEN" (IA + Humain combinés).
 */
import { JiraClient } from '../clients/jira-client';
import { isCompletedComplexityStatus } from './developer-completed-complexity.kpi';
import { selectIAUSDisplayIssues } from './ia-comparison.kpi';
import type { IAComparisonScope } from './ia-comparison.kpi';
import type { DeliveryReadinessResult } from '../types/kpi.types';
import type { Result } from '../types/result.types';
import { success } from '../types/result.types';

function buildPeriodLabel(scope: IAComparisonScope): string {
  return 'sprintId' in scope ? `Sprint ${scope.sprintId}` : `${scope.startDate} → ${scope.endDate}`;
}

export async function calculateDeliveryReadiness(
  jiraClient: JiraClient,
  scope: IAComparisonScope,
): Promise<Result<DeliveryReadinessResult>> {
  const issuesResult = await selectIAUSDisplayIssues(jiraClient, scope);
  if (!issuesResult.success) return issuesResult;

  const issues = issuesResult.data;
  const totalCount = issues.length;
  const readyCount = issues.filter((issue) => isCompletedComplexityStatus(issue.fields.status.name)).length;
  const restCount = totalCount - readyCount;
  const readyPercentage = totalCount > 0 ? Math.round((readyCount / totalCount) * 1000) / 10 : 0;

  return success({
    periodLabel: buildPeriodLabel(scope),
    totalCount,
    readyCount,
    restCount,
    readyPercentage,
    segments: [
      {
        label: 'Terminé / Prêt à livrer',
        value: readyCount,
        percentage: readyPercentage,
        color: '#22c55e',
      },
      {
        label: 'Reste du sprint',
        value: restCount,
        percentage: Math.round((100 - readyPercentage) * 10) / 10,
        color: '#e5e7eb',
      },
    ],
  });
}
