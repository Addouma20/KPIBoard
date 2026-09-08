import React, { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { DeliveryReadinessResult } from '../../types/kpi.types';
import { getDeliveryReadinessThreshold } from '../../kpi/thresholds.config';
import KPITooltip from './KPITooltip';

interface DeliveryReadinessCardProps {
  projectKey: string;
  startDate: string;
  endDate: string;
  sprintId?: number;
}

const DeliveryReadinessCard: React.FC<DeliveryReadinessCardProps> = ({ projectKey, startDate, endDate, sprintId }) => {
  const [data, setData] = useState<DeliveryReadinessResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sprintId && (!projectKey || !startDate || !endDate)) return;
    let cancelled = false;

    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const params = sprintId
          ? new URLSearchParams({ sprintId: String(sprintId) })
          : new URLSearchParams({ projectKey, startDate, endDate });
        const res = await fetch(`/api/kpi/delivery-readiness?${params}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: DeliveryReadinessResult = await res.json();
        if (!cancelled) setData(json);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erreur inconnue');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchData();
    return () => { cancelled = true; };
  }, [projectKey, startDate, endDate, sprintId]);

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm animate-pulse min-h-[220px]">
        <div className="h-4 bg-gray-200 rounded w-1/3 mb-6" />
        <div className="h-40 bg-gray-100 rounded-full w-40 mx-auto" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px]">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Prêt à livrer</h3>
        <p className="text-red-500 text-sm">{error}</p>
        <p className="text-gray-400 text-xs mt-2">Vérifiez la connexion Jira et réessayez.</p>
      </div>
    );
  }

  if (!data || data.totalCount === 0) {
    return (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px]">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Prêt à livrer</h3>
        <p className="text-gray-400 text-sm">Aucune donnée disponible.</p>
      </div>
    );
  }

  const threshold = getDeliveryReadinessThreshold(data.readyPercentage);

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-8 shadow-sm min-h-[220px] flex flex-col items-center justify-center">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-1 text-center">
        <KPITooltip content={(
          <div className="space-y-2">
            <p className="font-semibold">Prêt à livrer</p>
            <p className="opacity-90">
              Part des US, Bug et US technique (parmi celles affichées dans US Dev IA Workflow et
              US Dev Humain/IA GEN) en statut Done, Prêt pour livraison ou Prêt pour déploiement,
              par rapport au reste du sprint.
            </p>
            <p className="font-mono text-[11px]">
              = {data.readyCount} / {data.totalCount} × 100 = {data.readyPercentage}%
            </p>
          </div>
        )}>
          📦 Prêt à livrer
        </KPITooltip>
      </h3>

      <div className="flex items-center justify-center gap-8 mt-2 flex-1 w-full max-w-[70%] mx-auto">
        <div className="relative w-44 h-44 sm:w-48 sm:h-48 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data.segments}
                dataKey="value"
                nameKey="label"
                innerRadius={62}
                outerRadius={90}
                paddingAngle={2}
                stroke="none"
              >
                {data.segments.map((segment) => (
                  <Cell key={segment.label} fill={segment.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value, name) => [`${value ?? 0}`, `${name ?? ''}`]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-4xl font-extrabold tabular-nums" style={{ color: threshold.color }}>
              {data.readyPercentage}%
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2 text-xs text-left">
          {data.segments.map((segment) => (
            <span key={segment.label} className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: segment.color }} />
              <span className="text-gray-600">{segment.label}</span>
              <span className="font-semibold text-gray-800">{segment.value}</span>
              <span className="text-gray-400">({segment.percentage}%)</span>
            </span>
          ))}
          <span
            className="mt-1 text-xs font-semibold px-2.5 py-1 rounded-full w-fit"
            style={{ backgroundColor: `${threshold.color}15`, color: threshold.color }}
          >
            {threshold.label}
          </span>
        </div>
      </div>
    </div>
  );
};

export default DeliveryReadinessCard;
