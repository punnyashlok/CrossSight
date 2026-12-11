import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  EyeOff,
  Film,
  Flame,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Upload,
} from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { cocoDetector } from '@/src/services/cv/cocoDetector';
import { CentroidObjectTracker } from '@/src/services/cv/objectTracker';
import { NearMissRiskEngine } from '@/src/services/cv/riskEngine';
import { HeatmapPoint, renderVisionOverlay } from '@/src/services/cv/canvasRenderer';
import {
  DEMO_SCENARIOS,
  DemoScenarioId,
  SimulatedRoadScenario,
} from '@/src/services/demo/simulatedScenarioEngine';
import { generateSampleWebmClip } from '@/src/services/demo/sampleVideoGenerator';
import { AnalysisSession, RiskEvent, TrackedObject } from '@/src/types';
import {
  CATEGORY_META,
  downloadTextFile,
  escapeCsvCell,
  formatSeconds,
  generateId,
  RISK_LEVEL_META,
} from '@/src/utils/formatters';

interface LoggedDetectionRow {
  trackId: string;
  category: string;
  confidence: number;
  frameTimeSec: number;
  bboxText: string;
}

export const VideoIntelligencePage: React.FC = () => {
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
    setActiveModule,
    setSelectedRiskEventId,
  } = useRaksha();

  const [mode, setMode] = useState<'real_video' | 'simulated_demo'>('real_video');
  const [inspectorTab, setInspectorTab] = useState<'events' | 'tracks'>('events');
  const [scenarioId, setScenarioId] = useState<DemoScenarioId>('urban_crossing');
  const [generatingClip, setGeneratingClip] = useState(false);

  // Live refs so toolbar toggles & sliders apply immediately mid-stream
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const zonesRef = useRef(zones);
  zonesRef.current = zones;
  const locationsRef = useRef(locations);
  locationsRef.current = locations;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackerRef = useRef(new CentroidObjectTracker());
  const riskEngineRef = useRef(new NearMissRiskEngine());
  const sessionRef = useRef<AnalysisSession | null>(null);
  const sessionEventsRef = useRef<RiskEvent[]>([]);
  const heatmapPointsRef = useRef<HeatmapPoint[]>([]);
  const timerRef = useRef<number | null>(null);
  const runningRef = useRef(false);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoFileName, setVideoFileName] = useState<string>('');
  const [videoError, setVideoError] = useState<string | null>(null);
  const [analysisState, setAnalysisState] = useState<'idle' | 'running' | 'paused' | 'completed'>(
    'idle'
  );
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [inferenceMs, setInferenceMs] = useState(0);

  const [activeTracks, setActiveTracks] = useState<TrackedObject[]>([]);
  const [detectionLog, setDetectionLog] = useState<LoggedDetectionRow[]>([]);
  const [sessionEvents, setSessionEvents] = useState<RiskEvent[]>([]);
  const [counts, setCounts] = useState({
    frames: 0,
    totalObjects: 0,
    pedestrians: 0,
    twoWheelers: 0,
    vehicles: 0,
    cyclists: 0,
  });

  // Simulated Demo Engine State (strictly separated)
  const simCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simEngineRef = useRef(new SimulatedRoadScenario());
  const simTrackerRef = useRef(new CentroidObjectTracker());
  const simRiskRef = useRef(new NearMissRiskEngine());
  const simTimerRef = useRef<number | null>(null);
  const simRunningRef = useRef(false);
  const simSessionRef = useRef<AnalysisSession | null>(null);
  const simEventsRef = useRef<RiskEvent[]>([]);
  const [simRunning, setSimRunning] = useState(false);

  useEffect(() => {
    return () => {
      runningRef.current = false;
      simRunningRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (simTimerRef.current !== null) window.clearTimeout(simTimerRef.current);
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const drawIdleZonesOnVideo = useCallback(() => {
    const video = videoRef.current;
    const canvas = overlayCanvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      renderVisionOverlay(ctx, canvas.width, canvas.height, {
        tracks: [],
        zones: zonesRef.current,
        zoneEvaluations: [],
        activeLinks: [],
      });
    }
  }, []);

  const stopRealAnalysis = useCallback(() => {
    runningRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    if (sessionRef.current) {
      updateSession(sessionRef.current.id, {
        ...sessionRef.current,
        endedAt: new Date().toISOString(),
      });
      sessionRef.current = null;
    }
    setAnalysisState((prev) => (prev === 'running' ? 'completed' : prev));
  }, [updateSession]);

  const loadVideoBlobOrFile = (blob: Blob, name: string) => {
    stopRealAnalysis();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    heatmapPointsRef.current = [];
    sessionEventsRef.current = [];

    const url = URL.createObjectURL(blob);
    setVideoUrl(url);
    setVideoFileName(name);
    setVideoError(null);
    setAnalysisState('idle');
    setSessionEvents([]);
    setDetectionLog([]);
    setActiveTracks([]);
    setCounts({
      frames: 0,
      totalObjects: 0,
      pedestrians: 0,
      twoWheelers: 0,
      vehicles: 0,
      cyclists: 0,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoError(null);

    const supportedTypes = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
    if (
      file.type &&
      !supportedTypes.includes(file.type) &&
      !file.name.match(/\.(mp4|webm|ogg|mov)$/i)
    ) {
      setVideoError(
        `Unsupported format (${file.type || file.name}). Please upload MP4, WebM, MOV, or OGG video.`
      );
      return;
    }
    loadVideoBlobOrFile(file, file.name);
  };

  const handleDownloadSampleClip = async () => {
    setGeneratingClip(true);
    setVideoError(null);
    try {
      const blob = await generateSampleWebmClip(scenarioId, 5000);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `crosssight-sample-${scenarioId}.webm`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Unable to generate WebM clip in this browser.'
      );
    } finally {
      setGeneratingClip(false);
    }
  };

  const handleLoadSampleClip = async () => {
    setGeneratingClip(true);
    setVideoError(null);
    try {
      const blob = await generateSampleWebmClip(scenarioId, 5000);
      loadVideoBlobOrFile(blob, `synthetic-sample-${scenarioId}.webm`);
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Unable to generate WebM clip in this browser.'
      );
    } finally {
      setGeneratingClip(false);
    }
  };

  const captureVideoThumb = useCallback((): string | undefined => {
    const v = videoRef.current;
    const o = overlayCanvasRef.current;
    if (!v || !v.videoWidth || !v.videoHeight) return undefined;
    try {
      const off = document.createElement('canvas');
      off.width = 480;
      off.height = Math.round((480 * v.videoHeight) / v.videoWidth);
      const ctx = off.getContext('2d');
      if (!ctx) return undefined;
      ctx.drawImage(v, 0, 0, off.width, off.height);
      if (o) ctx.drawImage(o, 0, 0, off.width, off.height);
      return off.toDataURL('image/jpeg', 0.65);
    } catch {
      return undefined;
    }
  }, []);

  const processRealVideoFrame = useCallback(async () => {
    if (!runningRef.current) return;
    const video = videoRef.current;
    const canvas = overlayCanvasRef.current;
    const curSettings = settingsRef.current;
    const curZones = zonesRef.current;

    if (!video || !canvas) return;
    if (video.ended) {
      stopRealAnalysis();
      setAnalysisState('completed');
      return;
    }

    if (video.paused || video.readyState < 2) {
      timerRef.current = window.setTimeout(processRealVideoFrame, curSettings.frameIntervalMs);
      return;
    }

    const t0 = performance.now();
    try {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const timestampMs = Math.round(video.currentTime * 1000);
      const rawDetections = await cocoDetector.detectFrame(video, {
        confidenceThreshold: curSettings.confidenceThreshold,
        enabledCategories: curSettings.enabledCategories,
        timestampMs,
      });

      const activeLocation = locationsRef.current.find(
        (l) => l.id === curSettings.activeLocationId
      );
      const tracks = trackerRef.current.update(rawDetections, timestampMs, curZones);

      const evalResult = riskEngineRef.current.evaluateFrame({
        tracks,
        zones: curZones,
        sessionId: sessionRef.current?.id || 'SES-VIDEO',
        timestampMs,
        frameTimeSec: video.currentTime,
        sensitivity: curSettings.riskSensitivity,
        source: 'video_analysis',
        locationId: activeLocation?.id,
        locationName: activeLocation?.name,
        captureThumbnail: captureVideoThumb,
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

      setCurrentTimeSec(video.currentTime);
      setActiveTracks(tracks);

      if (tracks.length > 0) {
        const newRows: LoggedDetectionRow[] = tracks.map((t) => ({
          trackId: t.trackId,
          category: CATEGORY_META[t.category].badgeText,
          confidence: Math.round(t.confidence * 100),
          frameTimeSec: Number(video.currentTime.toFixed(1)),
          bboxText: `[${t.bbox.x.toFixed(2)}, ${t.bbox.y.toFixed(2)}, ${t.bbox.width.toFixed(
            2
          )}, ${t.bbox.height.toFixed(2)}]`,
        }));
        setDetectionLog((prev) => [...newRows, ...prev].slice(0, 80));
      }

      const ped = tracks.filter((t) => t.category === 'person').length;
      const twoW = tracks.filter((t) => t.category === 'motorcycle').length;
      const veh = tracks.filter((t) => ['car', 'bus', 'truck'].includes(t.category)).length;
      const cyc = tracks.filter((t) => t.category === 'bicycle').length;
      const zoneViols = evalResult.zoneEvaluations.filter((z) => z.hasVehicleIntrusion).length;

      setCounts((prev) => ({
        frames: prev.frames + 1,
        totalObjects: prev.totalObjects + rawDetections.length,
        pedestrians: prev.pedestrians + ped,
        twoWheelers: prev.twoWheelers + twoW,
        vehicles: prev.vehicles + veh,
        cyclists: prev.cyclists + cyc,
      }));

      if (evalResult.events.length > 0) {
        sessionEventsRef.current = [...evalResult.events, ...sessionEventsRef.current];
        addRiskEvents(evalResult.events);
        setSessionEvents(sessionEventsRef.current);
      }

      const s = sessionRef.current;
      if (s) {
        s.framesProcessed += 1;
        s.durationSec = Math.round(video.duration || video.currentTime);
        s.totalDetections += rawDetections.length;
        s.pedestriansCount += ped;
        s.twoWheelersCount += twoW;
        s.vehiclesCount += veh;
        s.cyclistsCount += cyc;
        s.crossingViolationsCount += zoneViols;
        s.riskEventsCount += evalResult.events.length;
        s.highRiskCount += evalResult.events.filter((e) => e.riskLevel === 'HIGH').length;
        if (sessionEventsRef.current.length > 0) {
          s.averageRiskScore = Math.round(
            sessionEventsRef.current.reduce((acc, ev) => acc + ev.riskScore, 0) /
              sessionEventsRef.current.length
          );
        }
        if (s.framesProcessed % 4 === 0) {
          updateSession(s.id, { ...s });
        }
      }

      setInferenceMs(Math.round(performance.now() - t0));
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Frame detection failed on uploaded video.'
      );
      stopRealAnalysis();
      return;
    }

    if (runningRef.current) {
      timerRef.current = window.setTimeout(
        processRealVideoFrame,
        settingsRef.current.frameIntervalMs
      );
    }
  }, [addRiskEvents, captureVideoThumb, stopRealAnalysis, updateSession]);

  const startRealAnalysis = async () => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;
    setVideoError(null);

    const loaded = await loadCvModel();
    if (!loaded) {
      setVideoError(
        modelError || 'Failed to load COCO-SSD object detection model in browser.'
      );
      return;
    }

    if (analysisState === 'idle' || analysisState === 'completed') {
      trackerRef.current.reset();
      riskEngineRef.current.reset();
      heatmapPointsRef.current = [];
      sessionEventsRef.current = [];
      setSessionEvents([]);
      setDetectionLog([]);
      setCounts({
        frames: 0,
        totalObjects: 0,
        pedestrians: 0,
        twoWheelers: 0,
        vehicles: 0,
        cyclists: 0,
      });
      if (video.ended) video.currentTime = 0;

      const activeLoc = locations.find((l) => l.id === settings.activeLocationId);
      const newSession: AnalysisSession = {
        id: generateId('SES-VID'),
        name: videoFileName || 'Uploaded Road Footage',
        source: 'video_analysis',
        startedAt: new Date().toISOString(),
        durationSec: Math.round(video.duration || 0),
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
    }

    await video.play();
    runningRef.current = true;
    setAnalysisState('running');
    processRealVideoFrame();
  };

  const pauseRealAnalysis = () => {
    runningRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (videoRef.current) videoRef.current.pause();
    setAnalysisState('paused');
  };

  const seekToTimestamp = (sec: number) => {
    if (mode === 'real_video' && videoRef.current) {
      videoRef.current.currentTime = Math.max(0, sec);
      setCurrentTimeSec(sec);
    }
  };

  // --- Separate Deterministic Simulated Road Scenario ---
  const stopSim = useCallback(() => {
    simRunningRef.current = false;
    setSimRunning(false);
    if (simTimerRef.current !== null) {
      window.clearTimeout(simTimerRef.current);
      simTimerRef.current = null;
    }
    if (simSessionRef.current) {
      updateSession(simSessionRef.current.id, {
        ...simSessionRef.current,
        endedAt: new Date().toISOString(),
      });
      simSessionRef.current = null;
    }
  }, [updateSession]);

  const stepSim = useCallback(() => {
    if (!simRunningRef.current) return;
    const canvas = simCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const curSettings = settingsRef.current;
    const curZones = zonesRef.current;
    const dtSec = curSettings.frameIntervalMs / 1000;
    const { timeSec, detections, actors } = simEngineRef.current.step(dtSec);
    const filtered = detections.filter((d) => curSettings.enabledCategories[d.category]);

    const nowMs = Date.now();
    const tracks = simTrackerRef.current.update(filtered, nowMs, curZones);
    const activeLoc = locationsRef.current.find((l) => l.id === curSettings.activeLocationId);

    simEngineRef.current.drawScene(ctx, canvas.width, canvas.height, actors);

    const evalResult = simRiskRef.current.evaluateFrame({
      tracks,
      zones: curZones,
      sessionId: simSessionRef.current?.id || 'SES-SIM',
      timestampMs: nowMs,
      frameTimeSec: timeSec,
      sensitivity: curSettings.riskSensitivity,
      source: 'simulated_demo',
      locationId: activeLoc?.id,
      locationName: activeLoc?.name,
      captureThumbnail: () => canvas.toDataURL('image/jpeg', 0.6),
    });

    if (evalResult.conflictHotspots.length > 0) {
      heatmapPointsRef.current = [
        ...heatmapPointsRef.current,
        ...evalResult.conflictHotspots,
      ].slice(-120);
    }

    const offOverlay = document.createElement('canvas');
    offOverlay.width = canvas.width;
    offOverlay.height = canvas.height;
    const oCtx = offOverlay.getContext('2d');
    if (oCtx) {
      renderVisionOverlay(oCtx, canvas.width, canvas.height, {
        tracks,
        zones: curZones,
        zoneEvaluations: evalResult.zoneEvaluations,
        activeLinks: evalResult.activePairLinks,
        showPredictedVectors: curSettings.showPredictedVectors,
        privacyBlurEnabled: curSettings.privacyBlurEnabled,
        showHeatmap: curSettings.showHeatmap,
        heatmapPoints: heatmapPointsRef.current,
      });
      ctx.drawImage(offOverlay, 0, 0);
    }

    setCurrentTimeSec(timeSec);
    setActiveTracks(tracks);

    const ped = tracks.filter((t) => t.category === 'person').length;
    const twoW = tracks.filter((t) => t.category === 'motorcycle').length;
    const veh = tracks.filter((t) => ['car', 'bus', 'truck'].includes(t.category)).length;
    const cyc = tracks.filter((t) => t.category === 'bicycle').length;
    const zoneViols = evalResult.zoneEvaluations.filter((z) => z.hasVehicleIntrusion).length;

    setCounts((prev) => ({
      frames: prev.frames + 1,
      totalObjects: prev.totalObjects + filtered.length,
      pedestrians: prev.pedestrians + ped,
      twoWheelers: prev.twoWheelers + twoW,
      vehicles: prev.vehicles + veh,
      cyclists: prev.cyclists + cyc,
    }));

    if (tracks.length > 0) {
      setDetectionLog((prev) =>
        [
          ...tracks.map((t) => ({
            trackId: t.trackId,
            category: CATEGORY_META[t.category].badgeText,
            confidence: Math.round(t.confidence * 100),
            frameTimeSec: Number(timeSec.toFixed(1)),
            bboxText: `[${t.bbox.x.toFixed(2)}, ${t.bbox.y.toFixed(2)}, ${t.bbox.width.toFixed(
              2
            )}, ${t.bbox.height.toFixed(2)}]`,
          })),
          ...prev,
        ].slice(0, 60)
      );
    }

    if (evalResult.events.length > 0) {
      simEventsRef.current = [...evalResult.events, ...simEventsRef.current];
      addRiskEvents(evalResult.events);
      setSessionEvents(simEventsRef.current);
    }

    // Properly persist simulated session metrics
    const simSes = simSessionRef.current;
    if (simSes) {
      simSes.framesProcessed += 1;
      simSes.durationSec = Math.round(simSes.framesProcessed * dtSec);
      simSes.totalDetections += filtered.length;
      simSes.pedestriansCount += ped;
      simSes.twoWheelersCount += twoW;
      simSes.vehiclesCount += veh;
      simSes.cyclistsCount += cyc;
      simSes.crossingViolationsCount += zoneViols;
      simSes.riskEventsCount += evalResult.events.length;
      simSes.highRiskCount += evalResult.events.filter((e) => e.riskLevel === 'HIGH').length;
      if (simEventsRef.current.length > 0) {
        simSes.averageRiskScore = Math.round(
          simEventsRef.current.reduce((acc, ev) => acc + ev.riskScore, 0) /
            simEventsRef.current.length
        );
      }
      if (simSes.framesProcessed % 4 === 0) {
        updateSession(simSes.id, { ...simSes });
      }
    }

    if (simRunningRef.current) {
      simTimerRef.current = window.setTimeout(stepSim, settingsRef.current.frameIntervalMs);
    }
  }, [addRiskEvents, updateSession]);

  const startSim = () => {
    simEngineRef.current.setScenario(scenarioId);
    simEngineRef.current.reset();
    simTrackerRef.current.reset();
    simRiskRef.current.reset();
    heatmapPointsRef.current = [];
    simEventsRef.current = [];
    setSessionEvents([]);
    setDetectionLog([]);
    setCounts({
      frames: 0,
      totalObjects: 0,
      pedestrians: 0,
      twoWheelers: 0,
      vehicles: 0,
      cyclists: 0,
    });

    const activeLoc = locations.find((l) => l.id === settings.activeLocationId);
    const scenarioMeta = DEMO_SCENARIOS.find((d) => d.id === scenarioId);
    const simSes: AnalysisSession = {
      id: generateId('SES-SIM'),
      name: `Demo (${scenarioMeta?.label || 'Urban'}) — ${activeLoc?.name || 'Corridor'}`,
      source: 'simulated_demo',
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
    simSessionRef.current = simSes;
    addSession(simSes);

    simRunningRef.current = true;
    setSimRunning(true);
    stepSim();
  };

  const exportReport = (format: 'json' | 'csv') => {
    const payload = {
      generatedAt: new Date().toISOString(),
      mode,
      videoFileName: mode === 'real_video' ? videoFileName : `Demo (${scenarioId})`,
      summaryCounts: counts,
      events: sessionEvents,
    };
    if (format === 'json') {
      downloadTextFile(
        `crosssight-video-analysis-${Date.now()}.json`,
        JSON.stringify(payload, null, 2),
        'application/json'
      );
    } else {
      const headers = [
        'Event ID',
        'Source',
        'Timestamp Sec',
        'Risk Level',
        'Risk Score',
        'Visual TTP Sec',
        'Category',
        'Involved Tracks',
        'Reason',
        'Intervention',
      ];
      const rows = sessionEvents.map((ev) => [
        ev.id,
        ev.source,
        ev.frameTimeSec.toFixed(1),
        ev.riskLevel,
        ev.riskScore,
        ev.visualTtpSec ?? 'N/A',
        ev.category,
        ev.involvedTrackIds.join(' | '),
        ev.reason,
        ev.recommendedIntervention,
      ]);
      const csv = [headers, ...rows]
        .map((r) => r.map(escapeCsvCell).join(','))
        .join('\n');
      downloadTextFile(`crosssight-video-analysis-${Date.now()}.csv`, csv, 'text/csv');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-200/60 dark:bg-white/[0.05]">
          <button
            type="button"
            onClick={() => {
              stopSim();
              setMode('real_video');
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'real_video'
                ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Upload Video (Real AI)
          </button>
          <button
            type="button"
            onClick={() => {
              stopRealAnalysis();
              setMode('simulated_demo');
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
              mode === 'simulated_demo'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            Interactive Road Demo
          </button>
        </div>

        {/* Live Visualization Toggles + Location + Export */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              updateSettings({ showPredictedVectors: !settings.showPredictedVectors })
            }
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              settings.showPredictedVectors
                ? 'border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <Navigation className="h-3.5 w-3.5" />
            1s Vectors
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ showHeatmap: !settings.showHeatmap })}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              settings.showHeatmap
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : 'border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-400'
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
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              settings.privacyBlurEnabled
                ? 'border-teal-500/40 bg-teal-500/10 text-teal-600 dark:text-teal-300'
                : 'border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            Privacy Mask
          </button>

          <select
            value={settings.activeLocationId}
            onChange={(e) => updateSettings({ activeLocationId: e.target.value })}
            aria-label="Monitored location"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setActiveModule('pedestrian-safety')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Zones ({zones.filter((z) => z.enabled).length})
          </button>

          <button
            type="button"
            onClick={() => exportReport('csv')}
            disabled={sessionEvents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportReport('json')}
            disabled={sessionEvents.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05] disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {mode === 'simulated_demo' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-300">
          <span>
            <strong>DEMONSTRATION MODE – SIMULATED DATA:</strong>{' '}
            {DEMO_SCENARIOS.find((d) => d.id === scenarioId)?.description}
          </span>
          <div className="flex items-center gap-2">
            <select
              value={scenarioId}
              onChange={(e) => {
                const next = e.target.value as DemoScenarioId;
                setScenarioId(next);
                simEngineRef.current.setScenario(next);
                if (simRunning) startSim();
              }}
              aria-label="Select demo scenario"
              className="rounded-lg border border-amber-500/40 bg-white/80 dark:bg-[#14161B] px-2.5 py-1 text-xs text-zinc-900 dark:text-zinc-100"
            >
              {DEMO_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {(videoError || modelError) && mode === 'real_video' && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{videoError || modelError}</span>
        </div>
      )}

      {/* Main Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-zinc-950 overflow-hidden flex flex-col">
          {/* Player Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-[#14161B] border-b border-white/[0.07]">
            {mode === 'real_video' ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-zinc-100 cursor-pointer whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" />
                  {videoFileName ? 'Change Video' : 'Choose Video File'}
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime,video/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleLoadSampleClip}
                  disabled={generatingClip}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-xs font-medium text-teal-300 hover:bg-teal-500/20 disabled:opacity-50 whitespace-nowrap"
                >
                  <Film className="h-3.5 w-3.5" />
                  {generatingClip ? 'Preparing Clip...' : 'Load Sample Clip'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSampleClip}
                  disabled={generatingClip}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.06] disabled:opacity-50 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download WebM
                </button>

                {videoUrl && analysisState !== 'running' && (
                  <button
                    type="button"
                    onClick={startRealAnalysis}
                    disabled={modelStatus === 'loading'}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 hover:bg-white disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {modelStatus === 'loading'
                      ? 'Loading AI Model...'
                      : analysisState === 'paused'
                      ? 'Resume'
                      : 'Start Analysis'}
                  </button>
                )}

                {analysisState === 'running' && (
                  <button
                    type="button"
                    onClick={pauseRealAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </button>
                )}

                {(analysisState === 'running' || analysisState === 'paused') && (
                  <button
                    type="button"
                    onClick={stopRealAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-300 whitespace-nowrap"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {!simRunning ? (
                  <button
                    type="button"
                    onClick={startSim}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Run Road Demo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopSim}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop Demo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopSim();
                    simEngineRef.current.reset();
                    heatmapPointsRef.current = [];
                    setSessionEvents([]);
                    setDetectionLog([]);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.06] whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>
            )}

            <div className="font-mono text-xs text-zinc-400 tabular-nums">
              {mode === 'real_video'
                ? `${formatSeconds(currentTimeSec)} / ${formatSeconds(durationSec)}${
                    inferenceMs > 0 ? ` · ${inferenceMs} ms` : ''
                  }`
                : `Demo T+${currentTimeSec.toFixed(1)}s`}
            </div>
          </div>

          {/* Stage */}
          <div className="relative aspect-video w-full flex items-center justify-center bg-[#0B0C0F]">
            {mode === 'real_video' ? (
              videoUrl ? (
                <>
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    controls
                    onLoadedData={drawIdleZonesOnVideo}
                    onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || 0)}
                    onError={() =>
                      setVideoError(
                        'Could not decode this video file. Please try an MP4 (H.264) or WebM video.'
                      )
                    }
                    className="h-full w-full object-contain"
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                  />
                </>
              ) : (
                <div className="p-8 text-center max-w-md space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white/[0.06] text-zinc-300">
                    <Film className="h-5 w-5" />
                  </div>
                  <div className="font-display text-sm font-semibold text-zinc-100">
                    Upload Road Footage to Begin
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Choose an MP4 or WebM road clip to run real TensorFlow.js detection, 1.0s trajectory prediction, privacy masking, and crossing-zone conflict scoring—or load a synthetic WebM sample clip or Interactive Road Demo.
                  </p>
                </div>
              )
            ) : (
              <canvas
                ref={simCanvasRef}
                width={960}
                height={540}
                className="h-full w-full object-contain"
              />
            )}
          </div>

          {/* Unified Counter Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-6 border-t border-white/[0.08] bg-[#14161B] divide-x divide-y sm:divide-y-0 divide-white/[0.07] text-center py-2.5">
            {[
              { label: 'Frames', val: counts.frames },
              { label: 'Total Objects', val: counts.totalObjects },
              { label: 'Pedestrians', val: counts.pedestrians },
              { label: 'Two-Wheelers', val: counts.twoWheelers },
              { label: 'Cars / Heavy', val: counts.vehicles },
              { label: 'Cyclists', val: counts.cyclists },
            ].map((item) => (
              <div key={item.label} className="px-2 py-1">
                <div className="text-[11px] text-zinc-400">{item.label}</div>
                <div className="font-mono text-base font-semibold tabular-nums text-zinc-100">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Tabbed Inspector */}
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200/70 dark:border-white/[0.07] flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-white/[0.05] p-0.5">
              <button
                type="button"
                onClick={() => setInspectorTab('events')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  inspectorTab === 'events'
                    ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Risk Events ({sessionEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('tracks')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  inspectorTab === 'tracks'
                    ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                Tracked IDs ({activeTracks.length})
              </button>
            </div>
          </div>

          <div className="flex-1 max-h-[540px] overflow-y-auto divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
            {inspectorTab === 'events' ? (
              sessionEvents.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Risk events detected during playback appear here. Click any timestamp to jump directly to that frame.
                </div>
              ) : (
                sessionEvents.map((ev) => (
                  <div key={ev.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-mono font-semibold ${RISK_LEVEL_META[ev.riskLevel].textClass}`}
                      >
                        {ev.riskLevel} · {ev.riskScore}/100
                        {ev.visualTtpSec ? ` · ~${ev.visualTtpSec}s` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => seekToTimestamp(ev.frameTimeSec)}
                        className="font-mono text-teal-600 dark:text-teal-400 hover:underline"
                      >
                        @{formatSeconds(ev.frameTimeSec)}
                      </button>
                    </div>
                    <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      {ev.category}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {ev.reason}
                    </p>
                    <div className="pt-1 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-zinc-400">
                        {ev.involvedTrackIds.join(' ↔ ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRiskEventId(ev.id);
                          setActiveModule('near-miss');
                        }}
                        className="font-medium text-teal-600 dark:text-teal-400 hover:underline"
                      >
                        Explain Score
                      </button>
                    </div>
                  </div>
                ))
              )
            ) : detectionLog.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Detected road users and their persistent tracking coordinates will list here as frames are analysed.
              </div>
            ) : (
              detectionLog.slice(0, 40).map((row, idx) => (
                <div
                  key={`${row.trackId}-${row.frameTimeSec}-${idx}`}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-medium text-zinc-900 dark:text-zinc-100">
                      <span className="font-mono text-teal-600 dark:text-teal-400 mr-1.5">
                        {row.trackId}
                      </span>
                      {row.category}
                    </div>
                    <div className="font-mono text-[11px] text-zinc-400">{row.bboxText}</div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-zinc-500 shrink-0">
                    <div>{row.confidence}%</div>
                    <div>{row.frameTimeSec.toFixed(1)}s</div>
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
