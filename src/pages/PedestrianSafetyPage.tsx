import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Trash2, Upload } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { Point2D, PolygonZone } from '@/src/types';
import { filterByDatasetMode } from '@/src/services/analytics/metrics';
import { formatDateTime, formatSeconds } from '@/src/utils/formatters';

export const PedestrianSafetyPage: React.FC = () => {
  const {
    zones,
    addZone,
    updateZone,
    deleteZone,
    locations,
    riskEvents,
    datasetFilter,
  } = useRaksha();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);

  const [draftPoints, setDraftPoints] = useState<Point2D[]>([]);
  const [zoneName, setZoneName] = useState('New Pedestrian Crossing');
  const [zoneType, setZoneType] = useState<PolygonZone['zoneType']>('pedestrian_crossing');
  const [zoneLocationId, setZoneLocationId] = useState(locations[0]?.id || '');
  const [bgPreviewUrl, setBgPreviewUrl] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (bgPreviewUrl) URL.revokeObjectURL(bgPreviewUrl);
    };
  }, [bgPreviewUrl]);

  const drawEditorCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (bgImageRef.current) {
      ctx.drawImage(bgImageRef.current, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#14161B';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#1D2028';
      ctx.fillRect(0, 0, w * 0.1, h);
      ctx.fillRect(w * 0.9, 0, w * 0.1, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 14]);
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(w * 0.14 + i * (w * 0.09), h * 0.64, w * 0.05, h * 0.18);
      }
    }

    for (const z of zones) {
      if (z.points.length < 3) continue;
      ctx.save();
      ctx.beginPath();
      z.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      });
      ctx.closePath();
      ctx.fillStyle = z.enabled
        ? 'rgba(20, 184, 166, 0.18)'
        : 'rgba(161, 161, 170, 0.08)';
      ctx.fill();
      ctx.strokeStyle = z.enabled ? '#14B8A6' : '#71717A';
      ctx.lineWidth = z.enabled ? 2 : 1.25;
      ctx.stroke();

      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillStyle = z.enabled ? '#2DD4BF' : '#A1A1AA';
      ctx.fillText(z.name, z.points[0].x * w + 6, Math.max(18, z.points[0].y * h - 6));
      ctx.restore();
    }

    if (draftPoints.length > 0) {
      ctx.save();
      ctx.beginPath();
      draftPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      });
      if (draftPoints.length >= 3) ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
      if (draftPoints.length >= 3) ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();

      for (const pt of draftPoints) {
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FBBF24';
        ctx.fill();
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    drawEditorCanvas();
  });

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setEditorError(null);
    setDraftPoints((prev) => [...prev, { x, y }]);
  };

  const handleReferenceImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      bgImageRef.current = img;
      setBgPreviewUrl(url);
      drawEditorCanvas();
    };
    img.src = url;
  };

  const handleSaveZone = () => {
    if (!zoneName.trim()) {
      setEditorError('Enter a descriptive zone name before saving.');
      return;
    }
    if (draftPoints.length < 3) {
      setEditorError('Click at least 3 points on the road frame to define a crossing polygon.');
      return;
    }

    addZone({
      name: zoneName.trim(),
      zoneType,
      locationId: zoneLocationId || undefined,
      points: draftPoints,
      enabled: true,
    });
    setDraftPoints([]);
    setZoneName('Pedestrian Crossing Zone');
    setEditorError(null);
  };

  const crossingEvents = useMemo(() => {
    return filterByDatasetMode(riskEvents, datasetFilter).filter(
      (e) => Boolean(e.zoneId) || e.category.toLowerCase().includes('crossing')
    );
  }, [riskEvents, datasetFilter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Draw Pedestrian Crossing Zones
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Click 3 or more points on the frame below to outline a pedestrian crossing or school zone.
              </p>
            </div>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] cursor-pointer whitespace-nowrap">
              <Upload className="h-3.5 w-3.5" />
              Upload Road Image
              <input
                type="file"
                accept="image/*"
                onChange={handleReferenceImageUpload}
                className="hidden"
              />
            </label>
          </div>

          <div className="p-4 bg-[#0B0C0F]">
            <canvas
              ref={canvasRef}
              width={880}
              height={495}
              onClick={handleCanvasClick}
              className="w-full aspect-video rounded-lg cursor-crosshair"
            />
          </div>

          <div className="px-5 py-3 border-t border-zinc-200/70 dark:border-white/[0.07] flex flex-wrap items-center gap-5 text-xs">
            <span className="text-teal-600 dark:text-teal-400 font-medium">
              Teal: Safe Zone
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              Green: Pedestrian Inside
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-medium">
              Amber: Vehicle Intrusion
            </span>
            <span className="text-red-600 dark:text-red-400 font-medium">
              Red: Simultaneous Conflict
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
          <div className="p-5 space-y-3.5">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Save Zone ({draftPoints.length} points)
            </h3>

            {editorError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
                {editorError}
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Zone Name
              </label>
              <input
                type="text"
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Zone Type
              </label>
              <select
                value={zoneType}
                onChange={(e) => setZoneType(e.target.value as PolygonZone['zoneType'])}
                className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                <option value="pedestrian_crossing">Pedestrian Zebra Crossing</option>
                <option value="school_zone">School Zone Buffer</option>
                <option value="blind_junction">Blind Turn / Junction Apron</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Road Location
              </label>
              <select
                value={zoneLocationId}
                onChange={(e) => setZoneLocationId(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleSaveZone}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-3 py-2 text-xs font-semibold text-white dark:text-zinc-900 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Zone
              </button>
              <button
                type="button"
                onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
                disabled={draftPoints.length === 0}
                className="rounded-lg border border-zinc-200 dark:border-white/[0.12] px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.05] disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => setDraftPoints([])}
                disabled={draftPoints.length === 0}
                className="rounded-lg border border-zinc-200 dark:border-white/[0.12] px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.05] disabled:opacity-40"
              >
                Clear
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditorError(null);
                setDraftPoints([
                  { x: 0.16, y: 0.63 },
                  { x: 0.84, y: 0.63 },
                  { x: 0.88, y: 0.84 },
                  { x: 0.12, y: 0.84 },
                ]);
              }}
              className="w-full rounded-lg border border-zinc-200/80 dark:border-white/[0.1] px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-white/[0.04]"
            >
              Load Standard Zebra Crossing Template
            </button>
          </div>

          <div className="p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Saved Zones ({zones.length})
            </h3>
            <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {zones.map((z) => (
                <div key={z.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {z.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {z.points.length} vertices · {z.enabled ? 'Active' : 'Paused'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateZone(z.id, { enabled: !z.enabled })}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium border ${
                        z.enabled
                          ? 'border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                          : 'border-zinc-300 dark:border-white/[0.12] text-zinc-500'
                      }`}
                    >
                      <Check className="h-3 w-3" />
                      {z.enabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteZone(z.id)}
                      aria-label={`Delete ${z.name}`}
                      className="p-1.5 rounded text-zinc-400 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Crossing Violation Log */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200/70 dark:border-white/[0.07]">
          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Crossing-Zone Intrusions ({crossingEvents.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-zinc-50/80 dark:bg-white/[0.02] text-zinc-500 dark:text-zinc-400">
              <tr>
                <th className="px-5 py-2.5 font-medium">Event ID</th>
                <th className="px-5 py-2.5 font-medium">Zone</th>
                <th className="px-5 py-2.5 font-medium">Severity</th>
                <th className="px-5 py-2.5 font-medium">Observed Conflict</th>
                <th className="px-5 py-2.5 font-medium text-right">Frame Time</th>
                <th className="px-5 py-2.5 font-medium text-right">Recorded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
              {crossingEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-zinc-500">
                    No crossing-zone violations logged yet.
                  </td>
                </tr>
              ) : (
                crossingEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-5 py-3 font-mono text-teal-600 dark:text-teal-400">
                      {ev.id}
                    </td>
                    <td className="px-5 py-3 text-zinc-900 dark:text-zinc-100">
                      {ev.zoneName || 'Crossing Zone'}
                    </td>
                    <td className="px-5 py-3 font-mono">
                      {ev.riskLevel} ({ev.riskScore})
                    </td>
                    <td className="px-5 py-3 text-zinc-600 dark:text-zinc-300 max-w-md truncate">
                      {ev.reason}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">
                      {formatSeconds(ev.frameTimeSec)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-zinc-500">
                      {formatDateTime(ev.timestamp)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
