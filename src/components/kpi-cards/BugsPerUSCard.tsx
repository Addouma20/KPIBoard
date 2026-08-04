import React from 'react';
import type { SprintBugsResult } from '../../types/kpi.types';
import { getThresholdLevel, BUGS_PER_US_THRESHOLDS } from '../../kpi/thresholds.config';
import KPITooltip from './KPITooltip';

interface BugsPerUSCardProps {
  data: SprintBugsResult | null;
  isLoading: boolean;
  error: string | null;
}

const SEVERITY_COLORS: Record<string, string> = {
  blocker: '#CD3C14',
  critical: '#E05E00',
  major: '#FF7900',
  minor: '#32C832',
};

const BugsPerUSCard: React.FC<BugsPerUSCardProps> = ({ data, isLoading, error }) => {
  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm animate-pulse min-h-[220px]">
        <div className="h-4 bg-gray-200 rounded w-1/3 mb-6" />
        <div className="h-12 bg-gray-200 rounded w-1/4 mb-6" />
        <div className="flex justify-center mb-4">
          <div className="h-24 w-24 bg-gray-200 rounded-full" />
        </div>
        <div className="h-3 bg-gray-200 rounded w-2/3" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px]">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Bugs par US</h3>
        <p className="text-red-500 text-sm">{error}</p>
        <p className="text-gray-400 text-xs mt-2">Vérifiez la connexion Jira et réessayez.</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px]">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Bugs par US</h3>
        <p className="text-gray-400 text-sm">Aucune donnée disponible.</p>
      </div>
    );
  }

  const ratioValue = data.bugsPerUSRatio ?? 0;
  const threshold = getThresholdLevel(ratioValue, BUGS_PER_US_THRESHOLDS);
  const totalUS = data.issueDetails.length;
  const ratioFromFormula = totalUS > 0 ? data.totalBugs / totalUS : null;
  const ratioDisplay = (ratioFromFormula ?? ratioValue).toFixed(2);

  // Build conic gradient segments for donut
  const severities = ['blocker', 'critical', 'major', 'minor'] as const;
  const segments: { key: string; count: number; color: string }[] = severities
    .map((s) => ({ key: s, count: data.severityDistribution[s], color: SEVERITY_COLORS[s] ?? '#94a3b8' }))
    .filter((s) => s.count > 0);

  const totalSegments = segments.reduce((sum, s) => sum + s.count, 0);
  let gradientParts: string[] = [];
  let cumulative = 0;

  if (totalSegments > 0) {
    segments.forEach((seg) => {
      const start = (cumulative / totalSegments) * 360;
      cumulative += seg.count;
      const end = (cumulative / totalSegments) * 360;
      gradientParts.push(`${seg.color} ${start}deg ${end}deg`);
    });
  }

  const conicGradient =
    gradientParts.length > 0
      ? `conic-gradient(${gradientParts.join(', ')})`
      : '#e5e7eb';

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px] flex flex-col">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-1">
        <KPITooltip content={(
          <div className="space-y-2">
            <p className="font-semibold">KPI Bugs - Ratio bugs par US</p>
            <p className="font-mono text-[11px]">Ratio = Total Bugs liés / Total US du sprint</p>
            <p className="text-[11px] opacity-90">
              = {data.totalBugs} / {totalUS} = {ratioDisplay}
            </p>
            <p className="text-[11px] opacity-80">Répartition sévérité: Blocker=3, Critical=3, Major=2, Minor=1 (score pondéré distinct du ratio).</p>
          </div>
        )}>
          🐛 Bugs par US
        </KPITooltip>
      </h3>

      <div className="flex items-baseline gap-3 mb-4 mt-2">
        <span className="text-5xl font-extrabold tabular-nums" style={{ color: threshold.color }}>
          {ratioDisplay}
        </span>
        <span
          className="text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{ backgroundColor: `${threshold.color}15`, color: threshold.color }}
        >
          {threshold.label}
        </span>
      </div>

      {/* CSS donut chart */}
      {totalSegments > 0 && (
        <div className="flex items-center gap-5 mb-4">
          <div
            className="w-24 h-24 rounded-full flex-shrink-0"
            style={{
              background: conicGradient,
              mask: 'radial-gradient(circle at center, transparent 55%, black 56%)',
              WebkitMask: 'radial-gradient(circle at center, transparent 55%, black 56%)',
            }}
          />
          <div className="flex flex-col gap-1.5">
            {segments.map((seg) => (
              <span key={seg.key} className="flex items-center gap-2 text-xs text-gray-500">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="capitalize">{seg.key}</span>
                <span className="font-semibold text-gray-700">{seg.count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto space-y-1">
        <p className="text-sm text-gray-600 font-medium">
          {data.totalBugs} bugs / {totalUS} US
        </p>
        <p className="text-xs text-gray-400">
          Actifs : {data.totalActiveBugs} · Résolus : {data.totalResolvedBugs}
        </p>
      </div>
    </div>
  );
};

export default BugsPerUSCard;
