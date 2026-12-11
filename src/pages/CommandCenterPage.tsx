import React, { useMemo } from 'react';
import {
  ArrowRight,
  Camera,
  Film,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useRaksha } from '@/src/context/RakshaContext';
import {
  buildLocationTrendSeries,
  buildTimeTrendSeries,
  computeDashboardSummary,
  filterByDatasetMode,
} from '@/src/services/analytics/metrics';
import { formatDateTime, formatSourceLabel, RISK_LEVEL_META } from '@/src/utils/formatters';
import { DatasetBanner } from '@/src/components/common/DatasetBanner';

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#181B22',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 8,
  fontSize: 12,
  color: '#F4F4F5',
};

export const CommandCenterPage: React.FC = () => {
  const {
    sessions,
    riskEvents,
    incidents,
    datasetFilter,
    isLiveCameraActive,
    modelStatus,
    setActiveModule,
    setSelectedRiskEventId,
  } = useRaksha();

  const filteredSessions = useMemo(
    () => filterByDatasetMode(sessions, datasetFilter),
    [sessions, datasetFilter]
  );
  const filteredEvents = useMemo(
    () => filterByDatasetMode(riskEvents, datasetFilter),
    [riskEvents, datasetFilter]
  );
  const filteredIncidents = useMemo(
    () => filterByDatasetMode(incidents, datasetFilter),
    [incidents, datasetFilter]
  );

  const summary = useMemo(
    () => computeDashboardSummary(filteredSessions, filteredEvents, filteredIncidents),
    [filteredSessions, filteredEvents, filteredIncidents]
  );

  const timeTrend = useMemo(() => buildTimeTrendSeries(filteredEvents), [filteredEvents]);
  const locationTrends = useMemo(
    () => buildLocationTrendSeries(filteredEvents, filteredIncidents).slice(0, 5),
    [filteredEvents, filteredIncidents]
  );

  const activeMonitoringSessions = isLiveCameraActive ? 1 : 0;

  const kpis = [
    { label: 'Videos Analysed', value: summary.totalVideosAnalysed },
    { label: 'Objects Detected', value: summary.totalObjectsDetected },
    { label: 'Pedestrians', value: summary.pedestriansDetected },
    { label: 'Two-Wheelers', value: summary.twoWheelersDetected },
    { label: 'Risk Events', value: summary.riskEventsIdentified },
    {
      label: 'High-Risk Incidents',
      value: summary.highRiskIncidents,
      accent: 'text-red-500 dark:text-red-400',
    },
    { label: 'Avg Visual Risk', value: `${summary.averageRiskScore}/100` },
    { label: 'Active Cameras', value: activeMonitoringSessions },
  ];

  const recentIncidents = filteredIncidents.slice(0, 5);
  const recentSessions = filteredSessions.slice(0, 5);

  return (
    <div className="space-y-7">
      <DatasetBanner />

      {/* Operational Header + 3-Step Quick Guide */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Proactive Two-Wheeler &amp; Pedestrian Safety
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
            Analyse road footage locally in your browser to track vulnerable road users, spot crossing-zone encroachments, and flag near-miss risk indicators early.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => setActiveModule('video-intelligence')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 underline decoration-zinc-300 dark:decoration-zinc-700 underline-offset-4"
            >
              1. Upload road video or run demo
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('pedestrian-safety')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 underline decoration-zinc-300 dark:decoration-zinc-700 underline-offset-4"
            >
              2. Mark pedestrian crossings
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('incidents')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 underline decoration-zinc-300 dark:decoration-zinc-700 underline-offset-4"
            >
              3. Review &amp; export reports
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModule('video-intelligence')}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-4 py-2.5 text-xs font-semibold text-white dark:text-zinc-900 transition-colors whitespace-nowrap"
          >
            <Film className="h-4 w-4" />
            Analyse Road Video
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('live-monitoring')}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#14161B] hover:bg-zinc-50 dark:hover:bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 transition-colors whitespace-nowrap"
          >
            <Camera className="h-4 w-4" />
            Live Camera
          </button>
        </div>
      </div>

      {/* Unified KPI Strip */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="px-5 py-4">
              <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {kpi.label}
              </div>
              <div
                className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                  kpi.accent || 'text-zinc-900 dark:text-zinc-50'
                }`}
              >
                {typeof kpi.value === 'number' ? kpi.value.toLocaleString('en-IN') : kpi.value}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-2.5 bg-zinc-50/70 dark:bg-white/[0.02] border-t border-zinc-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Detection Engine:{' '}
              <strong className="font-medium text-zinc-700 dark:text-zinc-200">
                {modelStatus === 'ready'
                  ? 'Active in Browser'
                  : modelStatus === 'loading'
                  ? 'Loading...'
                  : modelStatus === 'error'
                  ? 'Unavailable'
                  : 'Ready on Demand'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Camera:{' '}
              <strong className="font-medium text-zinc-700 dark:text-zinc-200">
                {isLiveCameraActive ? 'Streaming Locally' : 'Idle'}
              </strong>
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-500" />
            On-device processing · No facial recognition
          </div>
        </div>
      </div>

      {/* Main Executive Split: Risk Trend + Analysis Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Near-Miss Activity Trend
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Total visual risk alerts vs high-risk escalations
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
            >
              Full Analytics
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          <div className="h-60 w-full">
            {timeTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                No risk events recorded for the selected view.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timeTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cmdRiskTeal" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.14)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#A1A1AA' }} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Events"
                    stroke="#14B8A6"
                    strokeWidth={2}
                    fill="url(#cmdRiskTeal)"
                  />
                  <Area
                    type="monotone"
                    dataKey="high"
                    name="High Risk"
                    stroke="#EF4444"
                    strokeWidth={2}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* High-Risk Corridors */}
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              High-Risk Corridors
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('risk-map')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
            >
              Open Map
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] flex-1">
            {locationTrends.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No location-tagged events yet.
              </div>
            ) : (
              locationTrends.map((loc) => (
                <div key={loc.location} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      <MapPin className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{loc.location}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {loc.crossingViolations} crossing intrusions
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                    <div className="text-red-500 dark:text-red-400 font-semibold">
                      {loc.highRisk} High
                    </div>
                    <div className="text-zinc-500 dark:text-zinc-400">{loc.events} Total</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Incident Triage + Recent Analysis Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Recent Incident Feed
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('incidents')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
            >
              Manage all
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] flex-1">
            {recentIncidents.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No incidents logged yet.
              </div>
            ) : (
              recentIncidents.map((inc) => (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => {
                    if (inc.riskEventId) setSelectedRiskEventId(inc.riskEventId);
                    setActiveModule('incidents');
                  }}
                  className="w-full text-left py-3 hover:bg-zinc-50 dark:hover:bg-white/[0.03] px-1.5 -mx-1.5 rounded-lg transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {inc.category}
                    </span>
                    <span
                      className={`font-mono font-semibold shrink-0 ${RISK_LEVEL_META[inc.riskLevel].textClass}`}
                    >
                      {inc.riskLevel} · {inc.riskScore}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="truncate">{inc.locationName || 'Location Unavailable'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono shrink-0">{formatDateTime(inc.createdAt)}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 dark:text-zinc-500">
                    {formatSourceLabel(inc.source)} · {inc.status}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Recent Analysis Sessions */}
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Recent Analysis Sessions
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('video-intelligence')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline"
            >
              New Session
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] flex-1">
            {recentSessions.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                No camera or video sessions recorded yet.
              </div>
            ) : (
              recentSessions.map((ses) => (
                <div key={ses.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {ses.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {formatSourceLabel(ses.source)} · {formatDateTime(ses.startedAt)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                    <div className="text-zinc-900 dark:text-zinc-100 font-medium">
                      {ses.totalDetections} det · {ses.riskEventsCount} risks
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {ses.framesProcessed} frames
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
