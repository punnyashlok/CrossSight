import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CameraOff,
  EyeOff,
  Film,
  Flame,
  Navigation,
  Play,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { cocoDetector } from '@/src/services/cv/cocoDetector';
import { CentroidObjectTracker } from '@/src/services/cv/objectTracker';
import { NearMissRiskEngine } from '@/src/services/cv/riskEngine';
import { HeatmapPoint, renderVisionOverlay } from '@/src/services/cv/canvasRenderer';
import { AnalysisSession, RiskEvent, TrackedObject } from '@/src/types';
import { CATEGORY_META, generateId, RISK_LEVEL_META } from '@/src/utils/formatters';

export const LiveMonitoringPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    locations,
    zones,
    modelStatus,
    modelError,
    loadCvModel,
    addSession,
    updateSession,
    addRiskEvents,
    setIsLiveCameraActive,
    setActiveModule,
  } = useRaksha();

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const zonesRef = useRef(zones);
  zonesRef.current = zones;
  const locationsRef = useRef(locations);
  locationsRef.current = locations;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef(new CentroidObjectTracker());
  const riskEngineRef = useRef(new NearMissRiskEngine());
  const heatmapPointsRef = useRef<HeatmapPoint[]>([]);
  const timerRef = useRef<number | null>(null);
  const sessionRef = useRef<AnalysisSession | null>(null);
  const sessionEventsRef = useRef<RiskEvent[]>([]);
  const runningRef = useRef(false);

  const [monitoring, setMonitoring] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [fps, setFps] = useState<number>(0);
  const [inferenceMs, setInferenceMs] = useState<number>(0);
  const [activeTracks, setActiveTracks] = useState<TrackedObject[]>([]);
  const [liveEvents, setLiveEvents] = useState<RiskEvent[]>([]);
  const [zoneConflictMsg, setZoneConflictMsg] = useState<string | null>(null);

  const stopMonitoring = useCallback(() => {
    runningRef.current = false;
    setMonitoring(false);
    setIsLiveCameraActive(false);

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (sessionRef.current) {
      updateSession(sessionRef.current.id, {
        ...sessionRef.current,
        endedAt: new Date().toISOString(),
      });
      sessionRef.current = null;
    }
  }, [setIsLiveCameraActive, updateSession]);

  useEffect(() => {
    return () => {
      stopMonitoring();
    };
  }, [stopMonitoring]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setDevices(list.filter((d) => d.kind === 'videoinput'));
    } catch {
      // Ignore before permission
    }
  }, []);

  useEffect(() => {
    refreshDevices();
  }, [refreshDevices]);

  const captureThumbnail = useCallback((): string | undefined => {
    const video = videoRef.current;
    const overlay = canvasRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return undefined;
    try {
      const off = document.createElement('canvas');
      off.width = 480;
      off.height = Math.round((480 * video.videoHeight) / video.videoWidth);
      const ctx = off.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(video, 0, 0, off.width, off.height);
      if (overlay) {
        ctx.drawImage(overlay, 0, 0, off.width, off.height);
      }
      return off.toDataURL('image/jpeg', 0.65);
    } catch {
      return undefined;
    }
  }, []);

  const runLoopFrame = useCallback(async () => {
    if (!runningRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const curSettings = settingsRef.current;
    const curZones = zonesRef.current;

    if (!video || !canvas || video.readyState < 2) {
      timerRef.current = window.setTimeout(runLoopFrame, curSettings.frameIntervalMs);
      return;
    }

    const t0 = performance.now();
    try {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const nowMs = Date.now();
      const rawDetections = await cocoDetector.detectFrame(video, {
        confidenceThreshold: curSettings.confidenceThreshold,
        enabledCategories: curSettings.enabledCategories,
        timestampMs: nowMs,
      });

      const activeLocation = locationsRef.current.find(
        (l) => l.id === curSettings.activeLocationId
      );
      const tracks = trackerRef.current.update(rawDetections, nowMs, curZones);

      const session = sessionRef.current;
      const elapsedSec = session
        ? (Date.now() - Date.parse(session.startedAt)) / 1000
        : 0;

      const evalResult = riskEngineRef.current.evaluateFrame({
        tracks,
        zones: curZones,
        sessionId: session?.id || 'SES-LIVE',
        timestampMs: nowMs,
        frameTimeSec: elapsedSec,
        sensitivity: curSettings.riskSensitivity,
        source: 'live_camera',
        locationId: activeLocation?.id,
        locationName: activeLocation?.name,
        captureThumbnail,
      });

      if (evalResult.conflictHotspots.length > 0) {
        heatmapPointsRef.current = [
          ...heatmapPointsRef.current,
          ...evalResult.conflictHotspots,
        ].slice(-120);
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderVisionOverlay(ctx, canvas.width, canvas.height, {
          tracks,
          zones: curZones,
          zoneEvaluations: evalResult.zoneEvaluations,
          activeLinks: evalResult.activePairLinks,
          showPredictedVectors: curSettings.showPredictedVectors,
          privacyBlurEnabled: curSettings.privacyBlurEnabled,
          showHeatmap: curSettings.showHeatmap,
          heatmapPoints: heatmapPointsRef.current,
        });
      }

      setActiveTracks(tracks);

      const conflictZone = evalResult.zoneEvaluations.find((z) => z.hasConflict);
      const intrusionZone = evalResult.zoneEvaluations.find((z) => z.hasVehicleIntrusion);
      if (conflictZone) {
        setZoneConflictMsg(
          `Simultaneous vehicle + pedestrian conflict in "${conflictZone.zone.name}"`
        );
      } else if (intrusionZone) {
        setZoneConflictMsg(`Vehicle entered crossing zone "${intrusionZone.zone.name}"`);
      } else {
        setZoneConflictMsg(null);
      }

      if (evalResult.events.length > 0) {
        sessionEventsRef.current = [...evalResult.events, ...sessionEventsRef.current];
        addRiskEvents(evalResult.events);
        setLiveEvents(sessionEventsRef.current.slice(0, 20));
      }

      if (session) {
        const pedCount = tracks.filter((t) => t.category === 'person').length;
        const twoWCount = tracks.filter((t) => t.category === 'motorcycle').length;
        const vehCount = tracks.filter((t) => ['car', 'bus', 'truck'].includes(t.category)).length;
        const cycCount = tracks.filter((t) => t.category === 'bicycle').length;
        const zoneViols = evalResult.zoneEvaluations.filter((z) => z.hasVehicleIntrusion).length;

        session.framesProcessed += 1;
        session.durationSec = Math.round(elapsedSec);
        session.totalDetections += rawDetections.length;
        session.pedestriansCount += pedCount;
        session.twoWheelersCount += twoWCount;
        session.vehiclesCount += vehCount;
        session.cyclistsCount += cycCount;
        session.crossingViolationsCount += zoneViols;
        session.riskEventsCount += evalResult.events.length;
        session.highRiskCount += evalResult.events.filter((e) => e.riskLevel === 'HIGH').length;
        if (sessionEventsRef.current.length > 0) {
          session.averageRiskScore = Math.round(
            sessionEventsRef.current.reduce((acc, ev) => acc + ev.riskScore, 0) /
              sessionEventsRef.current.length
          );
        }

        if (session.framesProcessed % 5 === 0) {
          updateSession(session.id, { ...session });
        }
      }

      const dt = Math.max(1, performance.now() - t0);
      setInferenceMs(Math.round(dt));
      setFps(Number((1000 / Math.max(dt, curSettings.frameIntervalMs)).toFixed(1)));
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Inference error on live frame.');
      stopMonitoring();
      return;
    }

    if (runningRef.current) {
      timerRef.current = window.setTimeout(runLoopFrame, settingsRef.current.frameIntervalMs);
    }
  }, [addRiskEvents, captureThumbnail, stopMonitoring, updateSession]);

  const startMonitoring = async () => {
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera access is unavailable in this browser. You can upload road footage in Video Lab instead.'
      );
      return;
    }

    const loaded = await loadCvModel();
    if (!loaded) {
      setCameraError(
        modelError ||
          'Unable to load the browser object detection model. Check connectivity or WebGL support.'
      );
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        video: settings.selectedCameraId
          ? {
              deviceId: { exact: settings.selectedCameraId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      await refreshDevices();

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      trackerRef.current.reset();
      riskEngineRef.current.reset();
      heatmapPointsRef.current = [];
      sessionEventsRef.current = [];
      setLiveEvents([]);

      const activeLoc = locations.find((l) => l.id === settings.activeLocationId);
      const newSession: AnalysisSession = {
        id: generateId('SES-LIVE'),
        name: `Live Camera — ${activeLoc?.name || 'Local Feed'}`,
        source: 'live_camera',
        startedAt: new Date().toISOString(),
        durationSec: 0,
        framesProcessed: 0,
        totalDetections: 0,
        pedestriansCount: 0,
        twoWheelersCount: 0,
        vehiclesCount: 0,
        cyclistsCount: 0,
        crossingViolationsCount: 0,
        riskEventsCount: 0,
        highRiskCount: 0,
        averageRiskScore: 0,
        locationId: activeLoc?.id,
        locationName: activeLoc?.name,
      };
      sessionRef.current = newSession;
      addSession(newSession);

      runningRef.current = true;
      setMonitoring(true);
      setIsLiveCameraActive(true);
      runLoopFrame();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Camera permission denied or device unavailable.';
      setCameraError(
        `Camera unavailable: ${msg}. You can switch to Video Lab to analyse uploaded road footage.`
      );
      stopMonitoring();
    }
  };

  const pedCount = activeTracks.filter((t) => t.category === 'person').length;
  const twoWCount = activeTracks.filter((t) => t.category === 'motorcycle').length;
  const fourWCount = activeTracks.filter((t) =>
    ['car', 'bus', 'truck'].includes(t.category)
  ).length;
  const cycCount = activeTracks.filter((t) => t.category === 'bicycle').length;

  return (
    <div className="space-y-5">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
        <div className="flex flex-wrap items-center gap-2">
          {!monitoring ? (
            <button
              type="button"
              onClick={startMonitoring}
              disabled={modelStatus === 'loading'}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white dark:text-zinc-900 transition-colors whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              {modelStatus === 'loading' ? 'Loading Detection Model...' : 'Start Camera Feed'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopMonitoring}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 hover:bg-red-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Feed
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              updateSettings({ showPredictedVectors: !settings.showPredictedVectors })
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              settings.showPredictedVectors
                ? 'border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Navigation className="h-3.5 w-3.5" />
            1s Vectors
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ showHeatmap: !settings.showHeatmap })}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              settings.showHeatmap
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : 'border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Heatmap
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({ privacyBlurEnabled: !settings.privacyBlurEnabled })
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              settings.privacyBlurEnabled
                ? 'border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            Privacy Mask
          </button>

          <button
            type="button"
            onClick={() => setActiveModule('pedestrian-safety')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-[#14161B] px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Zones ({zones.filter((z) => z.enabled).length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
          <span>{monitoring ? `${fps} FPS` : 'Idle'}</span>
          <span aria-hidden="true">·</span>
          <span>{monitoring ? `${inferenceMs} ms` : '—'}</span>
        </div>
      </div>

      {(cameraError || modelError) && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Camera or Model Unavailable</div>
              <p className="mt-0.5">{cameraError || modelError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('video-intelligence')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-zinc-900 shrink-0 whitespace-nowrap"
          >
            <Film className="h-3.5 w-3.5" />
            Open Video Lab
          </button>
        </div>
      )}

      {zoneConflictMsg && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
          {zoneConflictMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-950 overflow-hidden">
          <div className="relative aspect-video w-full flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-contain ${monitoring ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={canvasRef}
              className={`pointer-events-none absolute inset-0 h-full w-full object-contain ${
                monitoring ? 'block' : 'hidden'
              }`}
            />

            {!monitoring && (
              <div className="p-8 text-center max-w-md space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.06] text-zinc-300">
                  {cameraError ? <CameraOff className="h-5 w-5" /> : <Camera className="h-5 w-5" />}
                </div>
                <div className="font-display text-sm font-semibold text-zinc-100">
                  Camera Feed Standby
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click Start Camera Feed to request webcam permission and detect pedestrians, motorcycles, and crossing-zone conflicts locally on your device.
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-4 border-t border-white/[0.08] bg-[#14161B] divide-x divide-white/[0.07] text-center py-3">
            <div>
              <div className="text-[11px] text-zinc-400">Pedestrians</div>
              <div className="font-mono text-base font-semibold text-teal-400 tabular-nums">
                {pedCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Two-Wheelers</div>
              <div className="font-mono text-base font-semibold text-amber-400 tabular-nums">
                {twoWCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Cars / Heavy</div>
              <div className="font-mono text-base font-semibold text-zinc-100 tabular-nums">
                {fourWCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Cyclists</div>
              <div className="font-mono text-base font-semibold text-emerald-400 tabular-nums">
                {cycCount}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
          <div className="p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Detection Controls
            </h3>

            {devices.length > 0 && (
              <div>
                <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                  Camera Device
                </label>
                <select
                  value={settings.selectedCameraId}
                  onChange={(e) => updateSettings({ selectedCameraId: e.target.value })}
                  disabled={monitoring}
                  className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
                >
                  <option value="">Default System Camera</option>
                  {devices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                Location Tag
              </label>
              <select
                value={settings.activeLocationId}
                onChange={(e) => updateSettings({ activeLocationId: e.target.value })}
                className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-500 dark:text-zinc-400">Confidence Threshold</span>
                <span className="font-mono text-zinc-900 dark:text-zinc-100">
                  {Math.round(settings.confidenceThreshold * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.85}
                step={0.05}
                value={settings.confidenceThreshold}
                onChange={(e) =>
                  updateSettings({ confidenceThreshold: Number(e.target.value) })
                }
                className="w-full accent-teal-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-500 dark:text-zinc-400">Sampling Interval</span>
                <span className="font-mono text-zinc-900 dark:text-zinc-100">
                  {settings.frameIntervalMs} ms
                </span>
              </div>
              <input
                type="range"
                min={100}
                max={800}
                step={50}
                value={settings.frameIntervalMs}
                onChange={(e) =>
                  updateSettings({ frameIntervalMs: Number(e.target.value) })
                }
                className="w-full accent-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
                Risk Sensitivity
              </label>
              <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-white/[0.04] p-1 rounded-lg">
                {(['low', 'balanced', 'high'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => updateSettings({ riskSensitivity: lvl })}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                      settings.riskSensitivity === lvl
                        ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Active Tracks ({activeTracks.length})
            </h3>
            {activeTracks.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No road users currently in frame.
              </p>
            ) : (
              <div className="max-h-36 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-white/[0.06] text-xs">
                {activeTracks.map((t) => (
                  <div key={t.trackId} className="py-2 flex items-center justify-between font-mono">
                    <span className="text-zinc-900 dark:text-zinc-100">
                      {t.trackId} · {CATEGORY_META[t.category].badgeText}
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {Math.round(t.confidence * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            )}

            {liveEvents.length > 0 && (
              <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-2">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Recent Alerts
                </div>
                <div className="max-h-36 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                  {liveEvents.map((ev) => (
                    <div key={ev.id} className="py-2 text-xs">
                      <div className="flex justify-between font-mono">
                        <span className={RISK_LEVEL_META[ev.riskLevel].textClass}>
                          {ev.riskLevel} ({ev.riskScore})
                        </span>
                        <span className="text-zinc-500">{ev.involvedTrackIds.join(', ')}</span>
                      </div>
                      <div className="mt-0.5 text-zinc-600 dark:text-zinc-300 truncate">
                        {ev.category}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
