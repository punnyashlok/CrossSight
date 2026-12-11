import React, { useEffect, useMemo, useState } from 'react';
import { FilePlus2, Info, SlidersHorizontal } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { filterByDatasetMode } from '@/src/services/analytics/metrics';
import { simulateScoreForSensitivity } from '@/src/services/cv/riskEngine';
import { RiskEvent, RiskLevel, RiskSensitivity } from '@/src/types';
import {
  CATEGORY_META,
  formatDateTime,
  formatSeconds,
  formatSourceLabel,
  RISK_LEVEL_META,
} from '@/src/utils/formatters';
import { DatasetBanner } from '@/src/components/common/DatasetBanner';

type PairFilter = 'ALL' | '2W_PED' | 'VEH_PED' | 'CYCLIST' | '2W_VEH';

export const NearMissPage: React.FC = () => {
  const {
    riskEvents,
    incidents,
    datasetFilter,
    selectedRiskEventId,
    setSelectedRiskEventId,
    createIncidentFromRiskEvent,
    setActiveModule,
    settings,
  } = useRaksha();

  const [severityFilter, setSeverityFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [pairFilter, setPairFilter] = useState<PairFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [whatIfSensitivity, setWhatIfSensitivity] = useState<RiskSensitivity>(
    settings.riskSensitivity
  );

  const visibleEvents = useMemo(() => {
    const bySource = filterByDatasetMode(riskEvents, datasetFilter);
    return bySource.filter((ev) => {
      if (severityFilter !== 'ALL' && ev.riskLevel !== severityFilter) return false;
      const cats = ev.involvedCategories;
      if (pairFilter === '2W_PED' && !(cats.includes('motorcycle') && cats.includes('person'))) {
        return false;
      }
      if (
        pairFilter === 'VEH_PED' &&
        !(cats.includes('person') && cats.some((c) => ['car', 'bus', 'truck'].includes(c)))
      ) {
        return false;
      }
      if (pairFilter === 'CYCLIST' && !cats.includes('bicycle')) return false;
      if (
        pairFilter === '2W_VEH' &&
        !(cats.includes('motorcycle') && cats.some((c) => ['car', 'bus', 'truck'].includes(c)))
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${ev.category} ${ev.reason} ${ev.involvedTrackIds.join(' ')} ${
          ev.locationName || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [riskEvents, datasetFilter, severityFilter, pairFilter, searchQuery]);

  const [activeEvent, setActiveEvent] = useState<RiskEvent | null>(null);

  useEffect(() => {
    if (selectedRiskEventId) {
      const match = visibleEvents.find((e) => e.id === selectedRiskEventId);
      if (match) {
        if (activeEvent?.id !== match.id) setActiveEvent(match);
        return;
      }
    }
    if (!activeEvent || !visibleEvents.some((e) => e.id === activeEvent.id)) {
      setActiveEvent(visibleEvents[0] ?? null);
    }
  }, [selectedRiskEventId, visibleEvents, activeEvent]);

  const linkedIncident = activeEvent
    ? incidents.find((i) => i.riskEventId === activeEvent.id)
    : undefined;

  const whatIfResult = activeEvent
    ? simulateScoreForSensitivity(activeEvent.indicators, whatIfSensitivity)
    : null;

  return (
    <div className="space-y-5">
      <DatasetBanner />

      <div className="flex items-start gap-3 text-xs text-zinc-600 dark:text-zinc-400">
        <Info className="h-4 w-4 text-teal-500 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-medium text-zinc-900 dark:text-zinc-200">
            Explainable Near-Miss Visual Risk Lab:
          </strong>{' '}
          Inspect the 4 weighted 2D image-plane factors behind any alert, review estimated visual Time-to-Proximity (TTP), and test threshold sensitivity interactively. Monocular video cannot measure calibrated meters or km/h without camera calibration.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-200/60 dark:bg-white/[0.05]">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setSelectedRiskEventId(null);
                  setSeverityFilter(lvl);
                }}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  severityFilter === lvl
                    ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {lvl === 'ALL' ? 'All Levels' : lvl}
              </button>
            ))}
          </div>

          <select
            value={pairFilter}
            onChange={(e) => {
              setSelectedRiskEventId(null);
              setPairFilter(e.target.value as PairFilter);
            }}
            aria-label="Filter by interaction pair"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          >
            <option value="ALL">All Interaction Pairs</option>
            <option value="2W_PED">Two-Wheeler ↔ Pedestrian</option>
            <option value="VEH_PED">Car/Heavy ↔ Pedestrian</option>
            <option value="2W_VEH">Two-Wheeler ↔ Vehicle</option>
            <option value="CYCLIST">Vehicle ↔ Cyclist</option>
          </select>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSelectedRiskEventId(null);
              setSearchQuery(e.target.value);
            }}
            placeholder="Filter by track ID, location..."
            className="w-56 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Unified Split-Pane */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/70 dark:divide-white/[0.07] overflow-hidden">
        <div className="lg:col-span-2 flex flex-col">
          <div className="px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.07]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Near-Miss Events ({visibleEvents.length})
            </h3>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-[640px] overflow-y-auto">
            {visibleEvents.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                No near-miss events match your filters.
              </div>
            ) : (
              visibleEvents.map((ev) => {
                const selected = activeEvent?.id === ev.id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      setSelectedRiskEventId(ev.id);
                      setActiveEvent(ev);
                    }}
                    className={`w-full text-left px-5 py-3.5 transition-colors ${
                      selected
                        ? 'bg-zinc-100/90 dark:bg-white/[0.06]'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-mono font-semibold ${RISK_LEVEL_META[ev.riskLevel].textClass}`}
                      >
                        {ev.riskLevel} · {ev.riskScore}/100
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">
                        {ev.visualTtpSec ? `TTP ~${ev.visualTtpSec}s · ` : ''}
                        {formatSeconds(ev.frameTimeSec)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      {ev.category}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <span className="font-mono">{ev.involvedTrackIds.join(' · ')}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{formatSourceLabel(ev.source)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-3 p-6">
          {!activeEvent ? (
            <div className="py-20 text-center text-xs text-zinc-500">
              Select an event to inspect its factor breakdown and run a sensitivity simulation.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-zinc-200/70 dark:border-white/[0.07]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    <span>{activeEvent.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatSourceLabel(activeEvent.source)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(activeEvent.timestamp)}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    {activeEvent.category}
                  </h3>
                </div>

                <div className="text-right">
                  <div
                    className={`font-mono text-2xl font-bold tabular-nums ${RISK_LEVEL_META[activeEvent.riskLevel].textClass}`}
                  >
                    {activeEvent.riskScore}/100
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {activeEvent.visualTtpSec
                      ? `Visual TTP ~${activeEvent.visualTtpSec}s`
                      : RISK_LEVEL_META[activeEvent.riskLevel].label}
                  </div>
                </div>
              </div>

              {activeEvent.frameThumbnailDataUrl && (
                <div className="rounded-lg overflow-hidden bg-zinc-950">
                  <img
                    src={activeEvent.frameThumbnailDataUrl}
                    alt={`Captured frame at ${formatSeconds(activeEvent.frameTimeSec)}`}
                    className="w-full max-h-60 object-contain"
                  />
                </div>
              )}

              {/* Factor Bars */}
              <div className="space-y-3">
                <h4 className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Weighted Factor Breakdown
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  {[
                    {
                      label: 'Bounding-Box Proximity',
                      val: activeEvent.indicators.proximityScore,
                      max: 30,
                      color: 'bg-teal-500',
                    },
                    {
                      label: 'Converging Trajectory',
                      val: activeEvent.indicators.trajectoryScore,
                      max: 25,
                      color: 'bg-amber-500',
                    },
                    {
                      label: 'Crossing-Zone Intrusion',
                      val: activeEvent.indicators.zoneIntrusionScore,
                      max: 25,
                      color: 'bg-red-500',
                    },
                    {
                      label: 'Interaction Persistence',
                      val: activeEvent.indicators.persistenceScore,
                      max: 20,
                      color: 'bg-zinc-500 dark:bg-zinc-300',
                    },
                  ].map((bar) => (
                    <div key={bar.label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-zinc-600 dark:text-zinc-300">{bar.label}</span>
                        <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
                          {bar.val} / {bar.max}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full ${bar.color}`}
                          style={{ width: `${Math.min(100, (bar.val / bar.max) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Interactive What-If Sensitivity Calibration Simulator */}
              {whatIfResult && (
                <div className="rounded-lg border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-50/70 dark:bg-white/[0.02] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <div className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-teal-500" />
                      What-If Sensitivity Calibration
                    </div>
                    <div className="text-zinc-500 dark:text-zinc-400">
                      Under <strong className="capitalize">{whatIfSensitivity}</strong> sensitivity, this interaction scores{' '}
                      <span className={`font-mono font-semibold ${RISK_LEVEL_META[whatIfResult.level].textClass}`}>
                        {whatIfResult.score}/100 ({whatIfResult.level})
                      </span>
                    </div>
                  </div>
                  <div className="inline-flex rounded-lg bg-zinc-200/60 dark:bg-white/[0.06] p-0.5">
                    {(['low', 'balanced', 'high'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setWhatIfSensitivity(lvl)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                          whatIfSensitivity === lvl
                            ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3 border-y border-zinc-200/70 dark:border-white/[0.07] text-xs">
                <div>
                  <div className="text-zinc-500 dark:text-zinc-400">Involved Road Users</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {activeEvent.involvedCategories
                      .map((c) => CATEGORY_META[c].badgeText)
                      .join(' + ')}{' '}
                    <span className="font-mono text-zinc-500">
                      ({activeEvent.involvedTrackIds.join(', ')})
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500 dark:text-zinc-400">Location &amp; Timestamp</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {activeEvent.locationName || 'Location Unavailable'} ·{' '}
                    <span className="font-mono">@{formatSeconds(activeEvent.frameTimeSec)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Classification Reason
                  </div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {activeEvent.reason}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Recommended Intervention
                  </div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {activeEvent.recommendedIntervention}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                {linkedIncident ? (
                  <button
                    type="button"
                    onClick={() => setActiveModule('incidents')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.12] px-3.5 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-white/[0.06]"
                  >
                    Open Linked Incident ({linkedIncident.id})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      createIncidentFromRiskEvent(activeEvent);
                      setActiveModule('incidents');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-900"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Promote to Incident
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
