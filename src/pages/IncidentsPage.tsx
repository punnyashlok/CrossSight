import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Printer,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { filterByDatasetMode } from '@/src/services/analytics/metrics';
import { IncidentRecord, IncidentStatus, RiskLevel } from '@/src/types';
import {
  CATEGORY_META,
  downloadTextFile,
  escapeCsvCell,
  formatDateTime,
  formatSeconds,
  formatSourceLabel,
  RISK_LEVEL_META,
} from '@/src/utils/formatters';
import { DatasetBanner } from '@/src/components/common/DatasetBanner';

const ALL_STATUSES: IncidentStatus[] = [
  'New',
  'Under Review',
  'Verified',
  'Resolved',
  'False Positive',
];

export const IncidentsPage: React.FC = () => {
  const { incidents, updateIncident, deleteIncident, datasetFilter } = useRaksha();

  const [statusFilter, setStatusFilter] = useState<'ALL' | IncidentStatus>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<IncidentRecord | null>(null);
  const [remarksDraft, setRemarksDraft] = useState('');

  const filteredIncidents = useMemo(() => {
    return filterByDatasetMode(incidents, datasetFilter).filter((inc) => {
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
      if (severityFilter !== 'ALL' && inc.riskLevel !== severityFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${inc.id} ${inc.category} ${inc.locationName || ''} ${inc.detectionEvidence}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incidents, datasetFilter, statusFilter, severityFilter, query]);

  useEffect(() => {
    if (!selected || !filteredIncidents.some((i) => i.id === selected.id)) {
      const first = filteredIncidents[0] ?? null;
      if (selected !== first) {
        setSelected(first);
        setRemarksDraft(first?.remarks ?? '');
      }
    } else {
      const updated = filteredIncidents.find((i) => i.id === selected.id) ?? null;
      if (updated && updated !== selected) {
        setSelected(updated);
      }
    }
  }, [filteredIncidents, selected]);

  const handleSelectIncident = (inc: IncidentRecord) => {
    setSelected(inc);
    setRemarksDraft(inc.remarks);
  };

  const handleSaveRemarks = () => {
    if (!selected) return;
    updateIncident(selected.id, { remarks: remarksDraft });
  };

  const exportIncidents = (format: 'csv' | 'json') => {
    if (format === 'json') {
      downloadTextFile(
        `crosssight-incidents-${Date.now()}.json`,
        JSON.stringify(filteredIncidents, null, 2),
        'application/json'
      );
      return;
    }

    const headers = [
      'Incident ID',
      'Created At',
      'Source',
      'Human Verified',
      'Status',
      'Risk Level',
      'Risk Score',
      'Category',
      'Involved Road Users',
      'Location',
      'Coordinates',
      'Video Timestamp Sec',
      'Detection Evidence',
      'Recommended Action',
      'Remarks',
    ];

    const rows = filteredIncidents.map((i) => [
      i.id,
      i.createdAt,
      i.source,
      i.isHumanVerified ? 'Yes' : 'No (Automated Alert)',
      i.status,
      i.riskLevel,
      i.riskScore,
      i.category,
      i.involvedRoadUsers.join(' | '),
      i.locationName || 'Location Unavailable',
      i.coordinates ? `${i.coordinates.lat}, ${i.coordinates.lng}` : 'Unavailable',
      i.videoTimestampSec.toFixed(1),
      i.detectionEvidence,
      i.recommendedAction,
      i.remarks,
    ]);

    const csv = [headers, ...rows]
      .map((r) => r.map(escapeCsvCell).join(','))
      .join('\n');
    downloadTextFile(`crosssight-incidents-${Date.now()}.csv`, csv, 'text/csv');
  };

  return (
    <div className="space-y-5">
      <DatasetBanner />

      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | IncidentStatus)}
            aria-label="Filter by status"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          >
            <option value="ALL">All Statuses</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'ALL' | RiskLevel)}
            aria-label="Filter by severity"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="HIGH">High Risk</option>
            <option value="MEDIUM">Medium Risk</option>
            <option value="LOW">Low Risk</option>
          </select>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, category, location..."
            className="w-56 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportIncidents('csv')}
            disabled={filteredIncidents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportIncidents('json')}
            disabled={filteredIncidents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] disabled:opacity-40 whitespace-nowrap"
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
            Print Report
          </button>
        </div>
      </div>

      {/* Unified Split-Pane Incident Workspace */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/70 dark:divide-white/[0.07] overflow-hidden">
        <div className="lg:col-span-2 flex flex-col no-print">
          <div className="px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.07]">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Incident Queue ({filteredIncidents.length})
            </h3>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] max-h-[640px] overflow-y-auto">
            {filteredIncidents.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                No incidents match the active filters.
              </div>
            ) : (
              filteredIncidents.map((inc) => {
                const isSelected = selected?.id === inc.id;
                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => handleSelectIncident(inc)}
                    className={`w-full text-left px-5 py-3.5 transition-colors ${
                      isSelected
                        ? 'bg-zinc-100/90 dark:bg-white/[0.06]'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-teal-600 dark:text-teal-400 font-semibold">
                        {inc.id}
                      </span>
                      <span
                        className={`font-mono font-semibold ${RISK_LEVEL_META[inc.riskLevel].textClass}`}
                      >
                        {inc.riskLevel} · {inc.riskScore}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      {inc.category}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span>{inc.status}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inc.isHumanVerified ? 'Human Verified' : 'Automated Alert'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatDateTime(inc.createdAt)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-3 p-6 print-only-full">
          {!selected ? (
            <div className="py-20 text-center text-xs text-zinc-500">
              Select an incident to inspect evidence, verify status, or print a report.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="hidden print:flex items-center justify-between border-b border-zinc-300 pb-3 text-[11px] text-zinc-700">
                <div>
                  <div className="font-bold uppercase tracking-wider text-zinc-900">
                    CrossSight · Road Safety Incident Audit Brief
                  </div>
                  <div>
                    Dataset Classification:{' '}
                    {selected.source === 'simulated_demo'
                      ? 'DEMONSTRATION MODE – SIMULATED DATA'
                      : 'Browser-Local CV Detection'}
                  </div>
                </div>
                <div className="text-right font-mono">
                  Printed {new Date().toLocaleString()}
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200/70 dark:border-white/[0.07] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    <span>{selected.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatSourceLabel(selected.source)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(selected.createdAt)}</span>
                  </div>
                  <h2 className="mt-1.5 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    {selected.category}
                  </h2>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    {selected.isHumanVerified ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <UserCheck className="h-3.5 w-3.5" />
                        Human-Verified Incident
                      </span>
                    ) : (
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        Automated Visual Risk Alert (Pending Verification)
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <div
                    className={`font-mono text-2xl font-bold tabular-nums ${RISK_LEVEL_META[selected.riskLevel].textClass}`}
                  >
                    {selected.riskScore}/100
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {selected.riskLevel} Visual Risk
                  </div>
                </div>
              </div>

              {selected.frameThumbnailDataUrl && (
                <div className="rounded-lg overflow-hidden bg-zinc-950">
                  <img
                    src={selected.frameThumbnailDataUrl}
                    alt={`Incident ${selected.id} evidence frame`}
                    className="w-full max-h-60 object-contain"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3 border-y border-zinc-200/70 dark:border-white/[0.07] text-xs">
                <div>
                  <div className="text-zinc-500 dark:text-zinc-400">Involved Road Users</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {selected.involvedRoadUsers
                      .map((u) => CATEGORY_META[u]?.badgeText || u)
                      .join(', ')}{' '}
                    <span className="font-mono text-zinc-500">
                      ({selected.involvedTrackIds.join(', ')})
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-zinc-500 dark:text-zinc-400">Location &amp; Timestamp</div>
                  <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">
                    {selected.locationName || 'Location Unavailable'} ·{' '}
                    <span className="font-mono">@{formatSeconds(selected.videoTimestampSec)}</span>
                  </div>
                  <div className="font-mono text-[11px] text-zinc-500">
                    {selected.coordinates
                      ? `GPS: ${selected.coordinates.lat.toFixed(4)}, ${selected.coordinates.lng.toFixed(4)}`
                      : 'GPS: Unavailable'}
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Detection Evidence
                  </div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {selected.detectionEvidence}
                  </p>
                </div>

                <div>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Recommended Action
                  </div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
                    {selected.recommendedAction}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-3 no-print">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Review Status:
                    </label>
                    <select
                      value={selected.status}
                      onChange={(e) =>
                        updateIncident(selected.id, {
                          status: e.target.value as IncidentStatus,
                        })
                      }
                      className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteIncident(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Officer Remarks
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={remarksDraft}
                      onChange={(e) => setRemarksDraft(e.target.value)}
                      placeholder="Add inspection notes or enforcement remarks..."
                      className="flex-1 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                    />
                    <button
                      type="button"
                      onClick={handleSaveRemarks}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-900 whitespace-nowrap"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
