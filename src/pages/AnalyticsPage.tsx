import React, { useMemo, useState } from 'react';
import { Download, Lightbulb, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useRaksha } from '@/src/context/RakshaContext';
import {
  buildHourlyRiskDistribution,
  buildInteractionPairBreakdown,
  buildLocationTrendSeries,
  buildRoadUserDistribution,
  filterByDatasetMode,
} from '@/src/services/analytics/metrics';
import { generateSafetyRecommendations } from '@/src/services/analytics/recommendations';
import { RiskLevel } from '@/src/types';
import { downloadTextFile, escapeCsvCell } from '@/src/utils/formatters';
import { DatasetBanner } from '@/src/components/common/DatasetBanner';

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#181B22',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 8,
  fontSize: 12,
  color: '#F4F4F5',
};

export const AnalyticsPage: React.FC = () => {
  const { sessions, riskEvents, incidents, locations, datasetFilter } = useRaksha();

  const [locationFilter, setLocationFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filteredSessions = useMemo(() => {
    return filterByDatasetMode(sessions, datasetFilter).filter((s) => {
      if (locationFilter !== 'ALL' && s.locationId !== locationFilter) return false;
      const d = s.startedAt.slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
  }, [sessions, datasetFilter, locationFilter, startDate, endDate]);

  const filteredEvents = useMemo(() => {
    return filterByDatasetMode(riskEvents, datasetFilter).filter((e) => {
      if (locationFilter !== 'ALL' && e.locationId !== locationFilter) return false;
      if (riskFilter !== 'ALL' && e.riskLevel !== riskFilter) return false;
      const d = e.timestamp.slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
  }, [riskEvents, datasetFilter, locationFilter, riskFilter, startDate, endDate]);

  const filteredIncidents = useMemo(() => {
    return filterByDatasetMode(incidents, datasetFilter).filter((i) => {
      if (locationFilter !== 'ALL' && i.locationId !== locationFilter) return false;
      if (riskFilter !== 'ALL' && i.riskLevel !== riskFilter) return false;
      const d = i.createdAt.slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
  }, [incidents, datasetFilter, locationFilter, riskFilter, startDate, endDate]);

  const pairBreakdown = useMemo(
    () => buildInteractionPairBreakdown(filteredEvents),
    [filteredEvents]
  );
  const userDist = useMemo(() => buildRoadUserDistribution(filteredSessions), [filteredSessions]);
  const locationTrends = useMemo(
    () => buildLocationTrendSeries(filteredEvents, filteredIncidents),
    [filteredEvents, filteredIncidents]
  );
  const hourlyDist = useMemo(() => buildHourlyRiskDistribution(filteredEvents), [filteredEvents]);

  const recommendations = useMemo(
    () => generateSafetyRecommendations(filteredEvents, filteredIncidents),
    [filteredEvents, filteredIncidents]
  );

  const exportAnalytics = (format: 'csv' | 'json') => {
    if (format === 'json') {
      downloadTextFile(
        `crosssight-audit-analytics-${Date.now()}.json`,
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            datasetFilter,
            filters: { locationFilter, riskFilter, startDate, endDate },
            pairBreakdown,
            locationTrends,
            recommendations,
            riskEvents: filteredEvents,
          },
          null,
          2
        ),
        'application/json'
      );
      return;
    }

    const headers = [
      'Event ID',
      'Timestamp',
      'Source',
      'Location',
      'Category',
      'Risk Level',
      'Risk Score',
      'Visual TTP (s)',
      'Zone',
      'Reason',
    ];
    const rows = filteredEvents.map((e) => [
      e.id,
      e.timestamp,
      e.source,
      e.locationName || 'Unavailable',
      e.category,
      e.riskLevel,
      e.riskScore,
      e.visualTtpSec ?? 'N/A',
      e.zoneName || 'None',
      e.reason,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map(escapeCsvCell).join(','))
      .join('\n');
    downloadTextFile(`crosssight-audit-analytics-${Date.now()}.csv`, csv, 'text/csv');
  };

  return (
    <div className="space-y-6">
      <DatasetBanner />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            aria-label="Filter by location"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          >
            <option value="ALL">All Locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'ALL' | RiskLevel)}
            aria-label="Filter by risk level"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="HIGH">High Risk</option>
            <option value="MEDIUM">Medium Risk</option>
            <option value="LOW">Low Risk</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportAnalytics('csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportAnalytics('json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-white dark:text-zinc-900 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Audit Brief
          </button>
        </div>
      </div>

      {/* Specialized Engineering Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5">
          <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Interaction Pair Risk Matrix
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Which road-user pairs generate the highest conflict frequency
            </p>
          </div>
          <div className="h-56 w-full">
            {pairBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                No pairwise conflict data for active filter.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={pairBreakdown}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.14)" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                  <YAxis
                    type="category"
                    dataKey="pair"
                    width={136}
                    tick={{ fontSize: 11, fill: '#A1A1AA' }}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="events" name="Total Events" fill="#14B8A6" radius={[0, 5, 5, 0]} />
                  <Bar dataKey="highRisk" name="High Risk" fill="#EF4444" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5">
          <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Road-User Exposure Volume
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Cumulative frame detections across filtered corridors
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={userDist} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.14)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Detections" radius={[6, 6, 0, 0]}>
                  {userDist.map((u) => (
                    <Cell key={u.name} fill={u.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5">
          <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Location-Wise Risk &amp; Crossing Violations
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Corridor-level comparison of total conflicts vs crossing intrusions
            </p>
          </div>
          <div className="h-56 w-full">
            {locationTrends.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                No location trend records available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={locationTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.14)" />
                  <XAxis
                    dataKey="location"
                    tick={{ fontSize: 10, fill: '#A1A1AA' }}
                    tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Bar dataKey="events" name="Total Risk Events" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                  <Bar
                    dataKey="crossingViolations"
                    name="Crossing Intrusions"
                    fill="#F59E0B"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5">
          <div className="mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Hour-Wise Risk Distribution (24-Hour Cycle)
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Identifies peak commuter and low-light vulnerability windows
            </p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourlyDist} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.14)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#A1A1AA' }} interval={3} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="events" name="Risk Events" fill="#71717A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="highRisk" name="High Risk" fill="#EF4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200/70 dark:border-white/[0.07] flex items-center gap-2.5">
          <Lightbulb className="h-4 w-4 text-amber-500" />
          <div>
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Road Safety Intervention Recommendations
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Generated from recurring patterns observed in the filtered dataset
            </p>
          </div>
        </div>

        {recommendations.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No recurring risk patterns detected yet for the active filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-200/70 dark:divide-white/[0.07]">
            {recommendations.map((rec) => (
              <div key={rec.id} className="p-6 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-teal-600 dark:text-teal-400">
                    {rec.category}
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      rec.priority === 'HIGH'
                        ? 'text-red-500'
                        : rec.priority === 'MEDIUM'
                        ? 'text-amber-500'
                        : 'text-emerald-500'
                    }`}
                  >
                    {rec.priority} PRIORITY
                  </span>
                </div>
                <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {rec.title}
                </h3>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 space-y-1">
                  <div className="font-medium text-zinc-700 dark:text-zinc-300">
                    Triggered by:
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {rec.triggeredByIndicators.map((ind, i) => (
                      <li key={i}>{ind}</li>
                    ))}
                  </ul>
                </div>
                <div className="text-xs text-zinc-600 dark:text-zinc-300 space-y-1 pt-2 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  <div className="font-medium text-zinc-800 dark:text-zinc-200">
                    Recommended actions:
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {rec.actions.map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
