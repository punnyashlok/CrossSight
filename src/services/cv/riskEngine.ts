import {
  BoundingBox,
  DataSource,
  PolygonZone,
  RiskEvent,
  RiskIndicatorBreakdown,
  RiskLevel,
  RiskSensitivity,
  RoadUserCategory,
  TrackedObject,
  ZoneEvaluation,
} from '@/src/types';
import { generateId } from '@/src/utils/formatters';
import { evaluateZones } from './zoneGeometry';

interface PairHistoryState {
  firstCloseMs: number;
  lastSeenMs: number;
  consecutiveCloseFrames: number;
  lastEmittedMs: number;
  peakScore: number;
}

const VEHICLE_CATEGORIES: RoadUserCategory[] = ['motorcycle', 'car', 'bus', 'truck'];
const VRU_CATEGORIES: RoadUserCategory[] = ['person', 'bicycle'];

function isVehicle(cat: RoadUserCategory): boolean {
  return VEHICLE_CATEGORIES.includes(cat);
}

function isVRU(cat: RoadUserCategory): boolean {
  return VRU_CATEGORIES.includes(cat);
}

function boxEdgeGap(a: BoundingBox, b: BoundingBox): number {
  const dx = Math.max(0, Math.max(a.x - (b.x + b.width), b.x - (a.x + a.width)));
  const dy = Math.max(0, Math.max(a.y - (b.y + b.height), b.y - (a.y + a.height)));
  return Math.hypot(dx, dy);
}

function isRelevantInteraction(a: TrackedObject, b: TrackedObject): boolean {
  if ((isVehicle(a.category) && isVRU(b.category)) || (isVRU(a.category) && isVehicle(b.category))) {
    return true;
  }
  if (
    (a.category === 'motorcycle' && ['car', 'bus', 'truck'].includes(b.category)) ||
    (b.category === 'motorcycle' && ['car', 'bus', 'truck'].includes(a.category))
  ) {
    return true;
  }
  return false;
}

export function sensitivityMultiplier(sensitivity: RiskSensitivity): number {
  switch (sensitivity) {
    case 'low':
      return 0.82;
    case 'balanced':
      return 1.0;
    case 'high':
      return 1.2;
  }
}

export function classifyScore(score: number): RiskLevel {
  if (score >= 65) return 'HIGH';
  if (score >= 35) return 'MEDIUM';
  return 'LOW';
}

export function simulateScoreForSensitivity(
  indicators: RiskIndicatorBreakdown,
  sensitivity: RiskSensitivity
): { score: number; level: RiskLevel } {
  const raw =
    indicators.proximityScore +
    indicators.trajectoryScore +
    indicators.zoneIntrusionScore +
    indicators.persistenceScore;
  const score = Math.max(0, Math.min(100, Math.round(raw * sensitivityMultiplier(sensitivity))));
  return { score, level: classifyScore(score) };
}

function recommendIntervention(
  cats: RoadUserCategory[],
  inZone: boolean,
  riskLevel: RiskLevel
): string {
  const hasPed = cats.includes('person');
  const hasTwoWheeler = cats.includes('motorcycle');
  const hasCyclist = cats.includes('bicycle');

  if (inZone && hasPed) {
    return 'Enforce pedestrian crossing yield compliance; install raised zebra striping, advance rumble strips, and pedestrian refuge bollards.';
  }
  if (hasTwoWheeler && hasPed) {
    return 'Establish segregated two-wheeler channelization and protected pedestrian walkways with clear sightline setbacks.';
  }
  if (hasCyclist) {
    return 'Designate painted cycle buffers and enforce lateral clearance signage along shared urban corridors.';
  }
  if (riskLevel === 'HIGH') {
    return 'Conduct targeted junction speed calming and signal-phase separation audit for conflicting turning movements.';
  }
  return 'Continue monitoring trajectory patterns and review peak-hour traffic calming signage.';
}

function interactionCategoryLabel(cats: RoadUserCategory[], inZone: boolean): string {
  if (inZone && cats.includes('person')) return 'Pedestrian Crossing Conflict';
  if (cats.includes('motorcycle') && cats.includes('person')) return 'Two-Wheeler / Pedestrian Near-Miss';
  if (cats.includes('person')) return 'Vehicle / Pedestrian Proximity';
  if (cats.includes('bicycle')) return 'Vehicle / Cyclist Conflict';
  if (cats.includes('motorcycle')) return 'Two-Wheeler / Vehicle Cut-In';
  return 'Multi-Vehicle Conflict Indicator';
}

export interface FrameRiskEvaluation {
  events: RiskEvent[];
  zoneEvaluations: ZoneEvaluation[];
  activePairLinks: Array<{
    trackA: TrackedObject;
    trackB: TrackedObject;
    score: number;
    level: RiskLevel;
    visualTtpSec: number | null;
  }>;
  conflictHotspots: Array<{ x: number; y: number; weight: number }>;
}

/**
 * Explainable weighted Near-Miss Visual Risk Engine.
 * Evaluates 2D monocular bounding-box proximity, converging trajectory vectors,
 * visual Time-to-Proximity (TTP) proxy, crossing-zone intrusions, and persistence.
 */
export class NearMissRiskEngine {
  private pairStates: Map<string, PairHistoryState> = new Map();
  private zoneIntrusionCounts: Map<string, number> = new Map();
  private readonly cooldownMs = 3000;

  public reset(): void {
    this.pairStates.clear();
    this.zoneIntrusionCounts.clear();
  }

  public evaluateFrame(params: {
    tracks: TrackedObject[];
    zones: PolygonZone[];
    sessionId: string;
    timestampMs: number;
    frameTimeSec: number;
    sensitivity: RiskSensitivity;
    source: DataSource;
    locationId?: string;
    locationName?: string;
    captureThumbnail?: () => string | undefined;
  }): FrameRiskEvaluation {
    const {
      tracks,
      zones,
      sessionId,
      timestampMs,
      frameTimeSec,
      sensitivity,
      source,
      locationId,
      locationName,
      captureThumbnail,
    } = params;

    const zoneEvaluations = evaluateZones(tracks, zones);
    const mult = sensitivityMultiplier(sensitivity);
    const emittedEvents: RiskEvent[] = [];
    const activePairLinks: FrameRiskEvaluation['activePairLinks'] = [];
    const conflictHotspots: Array<{ x: number; y: number; weight: number }> = [];

    let cachedThumbnail: string | undefined;
    const getThumb = () => {
      if (cachedThumbnail === undefined && captureThumbnail) {
        cachedThumbnail = captureThumbnail() ?? '';
      }
      return cachedThumbnail || undefined;
    };

    for (let i = 0; i < tracks.length; i++) {
      for (let j = i + 1; j < tracks.length; j++) {
        const a = tracks[i];
        const b = tracks[j];
        if (!isRelevantInteraction(a, b)) continue;

        const pairKey =
          a.trackId < b.trackId ? `${a.trackId}|${b.trackId}` : `${b.trackId}|${a.trackId}`;

        const edgeGap = boxEdgeGap(a.bbox, b.bbox);
        const avgScale =
          (Math.hypot(a.bbox.width, a.bbox.height) + Math.hypot(b.bbox.width, b.bbox.height)) / 2;
        const normalizedGap = edgeGap / Math.max(0.06, avgScale);

        if (normalizedGap > 2.2) {
          this.pairStates.delete(pairKey);
          continue;
        }

        // Indicator 1: Proximity (0..30)
        const proximityScore = Math.round(
          Math.max(0, Math.min(30, (1 - normalizedGap / 1.8) * 30))
        );

        // Indicator 2: Converging Trajectory & Visual TTP proxy (0..25)
        const rx = b.centroid.x - a.centroid.x;
        const ry = b.centroid.y - a.centroid.y;
        const distCenter = Math.max(0.01, Math.hypot(rx, ry));
        const rvx = a.velocity.x - b.velocity.x;
        const rvy = a.velocity.y - b.velocity.y;
        const closingRate = (rvx * rx + rvy * ry) / distCenter;
        const visualTtpSec =
          closingRate > 0.02
            ? Number(Math.min(9.9, Math.max(0.1, edgeGap / closingRate)).toFixed(1))
            : null;
        const trajectoryScore =
          closingRate > 0.015 ? Math.round(Math.min(25, (closingRate / 0.28) * 25)) : 0;

        // Indicator 3: Crossing Zone Intrusion (0..25)
        const sharedZoneEval = zoneEvaluations.find(
          (ze) =>
            (ze.pedestriansInside.some((t) => t.trackId === a.trackId || t.trackId === b.trackId) &&
              ze.vehiclesInside.some((t) => t.trackId === a.trackId || t.trackId === b.trackId)) ||
            (ze.vehiclesInside.some((t) => t.trackId === a.trackId || t.trackId === b.trackId) &&
              normalizedGap < 1.1)
        );
        const zoneIntrusionScore = sharedZoneEval
          ? sharedZoneEval.hasConflict
            ? 25
            : 16
          : 0;

        // Indicator 4: Persistence & Repeated Interaction (0..20)
        const prevState = this.pairStates.get(pairKey);
        const isClose = proximityScore >= 14 || zoneIntrusionScore > 0;
        const state: PairHistoryState = prevState
          ? {
              ...prevState,
              lastSeenMs: timestampMs,
              consecutiveCloseFrames: isClose ? prevState.consecutiveCloseFrames + 1 : 0,
            }
          : {
              firstCloseMs: timestampMs,
              lastSeenMs: timestampMs,
              consecutiveCloseFrames: isClose ? 1 : 0,
              lastEmittedMs: 0,
              peakScore: 0,
            };

        const durationSec = Math.max(0, (timestampMs - state.firstCloseMs) / 1000);
        const persistenceScore = isClose
          ? Math.round(Math.min(20, state.consecutiveCloseFrames * 3 + durationSec * 4))
          : 0;

        const breakdown: RiskIndicatorBreakdown = {
          proximityScore,
          trajectoryScore,
          zoneIntrusionScore,
          persistenceScore,
        };

        const rawScore =
          proximityScore + trajectoryScore + zoneIntrusionScore + persistenceScore;
        const calibratedScore = Math.max(0, Math.min(100, Math.round(rawScore * mult)));
        state.peakScore = Math.max(state.peakScore, calibratedScore);
        this.pairStates.set(pairKey, state);

        const riskLevel = classifyScore(calibratedScore);

        if (calibratedScore >= 25) {
          activePairLinks.push({
            trackA: a,
            trackB: b,
            score: calibratedScore,
            level: riskLevel,
            visualTtpSec,
          });
          conflictHotspots.push({
            x: (a.groundPoint.x + b.groundPoint.x) / 2,
            y: (a.groundPoint.y + b.groundPoint.y) / 2,
            weight: calibratedScore / 100,
          });
        }

        if (calibratedScore >= 35 && timestampMs - state.lastEmittedMs >= this.cooldownMs) {
          state.lastEmittedMs = timestampMs;
          this.pairStates.set(pairKey, state);

          const reasons: string[] = [];
          if (proximityScore >= 16) reasons.push('tight 2D bounding-box proximity');
          if (trajectoryScore >= 10) {
            reasons.push(
              visualTtpSec !== null
                ? `converging trajectories (visual TTP ~${visualTtpSec}s)`
                : 'converging frame trajectories'
            );
          }
          if (zoneIntrusionScore > 0 && sharedZoneEval) {
            reasons.push(`simultaneous presence inside "${sharedZoneEval.zone.name}"`);
          }
          if (persistenceScore >= 8) reasons.push(`sustained overlap (${durationSec.toFixed(1)}s)`);

          const involvedCategories = [a.category, b.category];

          emittedEvents.push({
            id: generateId('RSK'),
            sessionId,
            timestamp: new Date().toISOString(),
            frameTimeSec,
            riskScore: calibratedScore,
            riskLevel,
            category: interactionCategoryLabel(involvedCategories, Boolean(sharedZoneEval)),
            involvedTrackIds: [a.trackId, b.trackId],
            involvedCategories,
            reason:
              reasons.length > 0
                ? `Visual risk indicator triggered by ${reasons.join(', ')}. (2D image-plane estimate, not calibrated physical distance.)`
                : 'Elevated multi-factor visual proximity indicator observed.',
            indicators: breakdown,
            zoneId: sharedZoneEval?.zone.id,
            zoneName: sharedZoneEval?.zone.name,
            locationId,
            locationName,
            source,
            frameThumbnailDataUrl: getThumb(),
            recommendedIntervention: recommendIntervention(
              involvedCategories,
              Boolean(sharedZoneEval),
              riskLevel
            ),
            durationSec: Number(durationSec.toFixed(1)),
            visualTtpSec,
          });
        }
      }
    }

    for (const ze of zoneEvaluations) {
      if (ze.hasVehicleIntrusion) {
        const count = (this.zoneIntrusionCounts.get(ze.zone.id) ?? 0) + 1;
        this.zoneIntrusionCounts.set(ze.zone.id, count);

        for (const v of ze.vehiclesInside) {
          conflictHotspots.push({
            x: v.groundPoint.x,
            y: v.groundPoint.y,
            weight: ze.hasConflict ? 0.9 : 0.55,
          });
        }

        const alreadyEmittedForZone = emittedEvents.some((e) => e.zoneId === ze.zone.id);
        if (!alreadyEmittedForZone && (ze.hasConflict || count % 12 === 1)) {
          const vehicleCats = ze.vehiclesInside.map((v) => v.category);
          const involvedTracks = [
            ...ze.vehiclesInside.map((v) => v.trackId),
            ...ze.pedestriansInside.map((p) => p.trackId),
          ];
          const involvedCategories: RoadUserCategory[] = Array.from(
            new Set([
              ...vehicleCats,
              ...(ze.hasPedestrian ? (['person'] as RoadUserCategory[]) : []),
            ])
          );

          const baseScore = ze.hasConflict ? 68 : 42;
          const calibrated = Math.max(0, Math.min(100, Math.round(baseScore * mult)));
          const riskLevel = classifyScore(calibrated);

          emittedEvents.push({
            id: generateId('RSK'),
            sessionId,
            timestamp: new Date().toISOString(),
            frameTimeSec,
            riskScore: calibrated,
            riskLevel,
            category: ze.hasConflict
              ? 'Crossing Zone Simultaneous Conflict'
              : 'Crossing Zone Vehicle Intrusion',
            involvedTrackIds: involvedTracks,
            involvedCategories,
            reason: ze.hasConflict
              ? `Vehicle (${ze.vehiclesInside.map((v) => v.trackId).join(', ')}) entered "${ze.zone.name}" while pedestrian(s) were present inside the crossing polygon.`
              : `Vehicle (${ze.vehiclesInside.map((v) => v.trackId).join(', ')}) entered designated pedestrian crossing zone "${ze.zone.name}".`,
            indicators: {
              proximityScore: ze.hasConflict ? 22 : 8,
              trajectoryScore: 12,
              zoneIntrusionScore: ze.hasConflict ? 25 : 20,
              persistenceScore: Math.min(15, count),
            },
            zoneId: ze.zone.id,
            zoneName: ze.zone.name,
            locationId,
            locationName,
            source,
            frameThumbnailDataUrl: getThumb(),
            recommendedIntervention: recommendIntervention(involvedCategories, true, riskLevel),
            durationSec: 0.5,
            visualTtpSec: null,
          });
        }
      }
    }

    for (const [key, state] of this.pairStates.entries()) {
      if (timestampMs - state.lastSeenMs > 4000) {
        this.pairStates.delete(key);
      }
    }

    return {
      events: emittedEvents,
      zoneEvaluations,
      activePairLinks,
      conflictHotspots,
    };
  }
}
