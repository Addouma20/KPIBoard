import React, { useEffect, useState } from 'react';
import type { DeveloperCompletedComplexityStats, SprintDeveloperCompletedComplexityResult } from '../../types/kpi.types';
import KPITooltip from './KPITooltip';

interface DeveloperCompletedComplexityCardProps {
  sprintId: number;
}

function formatPoints(points: number): string {
  return Number.isInteger(points) ? `${points}` : points.toFixed(1);
}

const DeveloperRow: React.FC<{ developer: DeveloperCompletedComplexityStats }> = ({ developer }) => (
  <tr className="hover:bg-gray-50 transition-colors">
    <td className="px-3 py-2.5">
      <span className="font-medium text-gray-800">{developer.displayName}</span>
    </td>
    <td className="px-3 py-2.5 text-right text-sm font-semibold tabular-nums text-orange-600">
      {formatPoints(developer.completedStoryPoints)}
    </td>
    <td className="px-3 py-2.5 text-right text-sm tabular-nums text-gray-600">
      {developer.eligibleIssueCount}
    </td>
    <td className="px-3 py-2.5 text-right text-sm tabular-nums text-gray-500">
      {developer.displayedIssueCount}
    </td>
    <td className="px-3 py-2.5 text-right text-sm tabular-nums">
      <span className={developer.eligibleIssuesWithoutStoryPoints > 0 ? 'font-medium text-amber-600' : 'text-gray-400'}>
        {developer.eligibleIssuesWithoutStoryPoints}
      </span>
    </td>
  </tr>
);

const DeveloperCompletedComplexityCard: React.FC<DeveloperCompletedComplexityCardProps> = ({ sprintId }) => {
  const [data, setData] = useState<SprintDeveloperCompletedComplexityResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchCompletedComplexity = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/kpi/developer-completed-complexity?sprintId=${encodeURIComponent(sprintId)}`);
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error?.message ?? `Erreur HTTP ${response.status}`);
        }

        const json: SprintDeveloperCompletedComplexityResult = await response.json();
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Erreur inconnue');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchCompletedComplexity();
    return () => { cancelled = true; };
  }, [sprintId]);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm animate-pulse min-h-[260px]">
        <div className="h-4 bg-gray-200 rounded w-1/3 mb-6" />
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[1, 2, 3].map((item) => <div key={item} className="h-16 bg-gray-100 rounded" />)}
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((item) => <div key={item} className="h-10 bg-gray-100 rounded" />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px]">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Points réalisés par développeur</h3>
        <p className="text-red-500 text-sm">{error}</p>
      </div>
    );
  }

  if (!data || data.developers.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px]">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Points réalisés par développeur</h3>
        <p className="text-gray-400 text-sm">Aucune donnée disponible pour ce sprint.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[260px] flex flex-col">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-1">
        <KPITooltip text={"Points de complexité réalisés par développeur\n\nFormule : Σ story_points des Story/User Story, Technical Story et Bug affichés dans les cartes US Dev IA Workflow et US Dev Humain/IA GEN, si leur statut est Done ou Ready for delivery/deployment.\n\nLes statuts Done utilisent isDoneStatus. Les statuts Ready for delivery/deployment sont acceptés localement pour cette carte.\n\nLes issues éligibles sans story points sont signalées comme alerte qualité et ne sont pas ajoutées au total."}>
          Points réalisés par développeur
        </KPITooltip>
      </h3>
      <p className="text-xs text-gray-400 mb-4">Complexité livrée sur les Story, Technical Story et Bug affichés des cartes IA/Humain</p>

      {data.totalEligibleIssuesWithoutStoryPoints > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700" role="status">
          {data.totalEligibleIssuesWithoutStoryPoints} issue{data.totalEligibleIssuesWithoutStoryPoints > 1 ? 's' : ''} éligible{data.totalEligibleIssuesWithoutStoryPoints > 1 ? 's' : ''} sans points de complexité : total potentiellement sous-estimé.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3 mb-5">
        <div className="rounded-lg border border-orange-100 bg-orange-50 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-orange-500 font-semibold">Points réalisés</div>
          <div className="mt-1 text-2xl font-bold text-orange-600 tabular-nums">{formatPoints(data.totalCompletedStoryPoints)}</div>
        </div>
        <div className="rounded-lg border border-green-100 bg-green-50 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-green-600 font-semibold">Issues éligibles</div>
          <div className="mt-1 text-2xl font-bold text-green-700 tabular-nums">{data.totalEligibleIssueCount}</div>
        </div>
        <div className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
          <div className="text-[11px] uppercase tracking-wide text-gray-500 font-semibold">Développeurs</div>
          <div className="mt-1 text-2xl font-bold text-gray-700 tabular-nums">{data.developers.length}</div>
        </div>
      </div>

      <div className="overflow-x-auto -mx-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              <th className="px-3 py-2">Développeur</th>
              <th className="px-3 py-2 text-right">Points</th>
              <th className="px-3 py-2 text-right">Issues éligibles</th>
              <th className="px-3 py-2 text-right">Issues affichées</th>
              <th className="px-3 py-2 text-right">Sans points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.developers.map((developer) => (
              <DeveloperRow key={developer.displayName} developer={developer} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DeveloperCompletedComplexityCard;