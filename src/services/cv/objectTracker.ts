import { BoundingBox, Point2D, PolygonZone, RawDetection, RoadUserCategory, TrackedObject } from '@/src/types';
import { isBBoxInZone } from './zoneGeometry';

function computeCentroid(bbox: BoundingBox): Point2D {
  return {
    x: bbox.x + bbox.width / 2,
    y: bbox.y + bbox.height / 2,
  };
}

function computeGroundPoint(bbox: BoundingBox): Point2D {
  return {
    x: bbox.x + bbox.width / 2,
    y: bbox.y + bbox.height,
  };
}

export function computeIoU(a: BoundingBox, b: BoundingBox): number {
  const xA = Math.max(a.x, b.x);
  const yA = Math.max(a.y, b.y);
  const xB = Math.min(a.x + a.width, b.x + b.width);
  const yB = Math.min(a.y + a.height, b.y + b.height);

  const interW = Math.max(0, xB - xA);
  const interH = Math.max(0, yB - yA);
  const interArea = interW * interH;
  if (interArea <= 0) return 0;

  const unionArea = a.width * a.height + b.width * b.height - interArea;
  return unionArea > 0 ? interArea / unionArea : 0;
}

function areCategoriesCompatible(a: RoadUserCategory, b: RoadUserCategory): boolean {
  if (a === b) return true;
  // Allow common two-wheeler flicker between motorcycle and bicycle
  if ((a === 'motorcycle' && b === 'bicycle') || (a === 'bicycle' && b === 'motorcycle')) {
    return true;
  }
  // Allow heavy vehicle label flicker between car/bus/truck
  const fourWheelers: RoadUserCategory[] = ['car', 'bus', 'truck'];
  if (fourWheelers.includes(a) && fourWheelers.includes(b)) {
    return true;
  }
  return false;
}

/**
 * Lightweight deterministic multi-object tracker using centroid association + IoU gating.
 * Maintains persistent track IDs across consecutive frames so detections are not reassigned
 * new IDs on every frame.
 */
export class CentroidObjectTracker {
  private tracks: Map<string, TrackedObject> = new Map();
  private nextId = 1;
  private readonly maxMissedFrames: number;
  private readonly maxCentroidDistance: number;
  private readonly historyLimit = 18;

  constructor(options?: { maxMissedFrames?: number; maxCentroidDistance?: number }) {
    this.maxMissedFrames = options?.maxMissedFrames ?? 6;
    this.maxCentroidDistance = options?.maxCentroidDistance ?? 0.16;
  }

  public reset(): void {
    this.tracks.clear();
    this.nextId = 1;
  }

  public update(
    detections: RawDetection[],
    timestampMs: number,
    zones: PolygonZone[] = []
  ): TrackedObject[] {
    const activeTracks = Array.from(this.tracks.values());
    const matchedTrackIds = new Set<string>();
    const matchedDetectionIndices = new Set<number>();

    interface CandidatePair {
      trackIdx: number;
      detIdx: number;
      cost: number;
    }

    const candidates: CandidatePair[] = [];

    for (let t = 0; t < activeTracks.length; t++) {
      const track = activeTracks[t];
      const dtSec = Math.max(0.03, (timestampMs - track.lastSeenMs) / 1000);
      // Simple constant-velocity prediction for better association during motion
      const predictedCentroid: Point2D = {
        x: track.centroid.x + track.velocity.x * Math.min(dtSec, 0.5),
        y: track.centroid.y + track.velocity.y * Math.min(dtSec, 0.5),
      };

      for (let d = 0; d < detections.length; d++) {
        const det = detections[d];
        if (!areCategoriesCompatible(track.category, det.category)) continue;

        const detCentroid = computeCentroid(det.bbox);
        const dist = Math.hypot(
          detCentroid.x - predictedCentroid.x,
          detCentroid.y - predictedCentroid.y
        );
        const iou = computeIoU(track.bbox, det.bbox);

        // Gate distant matches unless IoU is strong
        if (dist > this.maxCentroidDistance && iou < 0.2) continue;

        const categoryPenalty = track.category === det.category ? 0 : 0.03;
        const cost = dist * 0.75 + (1 - iou) * 0.25 + categoryPenalty;
        candidates.push({ trackIdx: t, detIdx: d, cost });
      }
    }

    // Sort pairs by lowest association cost (greedy bipartite matching)
    candidates.sort((a, b) => a.cost - b.cost);

    for (const pair of candidates) {
      const track = activeTracks[pair.trackIdx];
      if (matchedTrackIds.has(track.trackId) || matchedDetectionIndices.has(pair.detIdx)) {
        continue;
      }

      const det = detections[pair.detIdx];
      const newCentroid = computeCentroid(det.bbox);
      const dtSec = Math.max(0.04, (timestampMs - track.lastSeenMs) / 1000);

      // Exponentially smoothed velocity vector in normalized screen units/sec
      const rawVx = (newCentroid.x - track.centroid.x) / dtSec;
      const rawVy = (newCentroid.y - track.centroid.y) / dtSec;
      const alpha = 0.45;
      const vx = track.velocity.x * (1 - alpha) + rawVx * alpha;
      const vy = track.velocity.y * (1 - alpha) + rawVy * alpha;
      const speedNorm = Math.hypot(vx, vy);

      const inZoneIds = zones
        .filter((z) => isBBoxInZone(det.bbox, z))
        .map((z) => z.id);

      const updated: TrackedObject = {
        ...track,
        category: det.category,
        confidence: det.confidence,
        bbox: det.bbox,
        centroid: newCentroid,
        groundPoint: computeGroundPoint(det.bbox),
        velocity: { x: vx, y: vy },
        speedNorm,
        history: [...track.history.slice(-(this.historyLimit - 1)), newCentroid],
        ageFrames: track.ageFrames + 1,
        missedFrames: 0,
        lastSeenMs: timestampMs,
        inZoneIds,
      };

      this.tracks.set(track.trackId, updated);
      matchedTrackIds.add(track.trackId);
      matchedDetectionIndices.add(pair.detIdx);
    }

    // Age unmatched tracks and prune expired ones
    for (const track of activeTracks) {
      if (!matchedTrackIds.has(track.trackId)) {
        const nextMissed = track.missedFrames + 1;
        if (nextMissed > this.maxMissedFrames) {
          this.tracks.delete(track.trackId);
        } else {
          this.tracks.set(track.trackId, {
            ...track,
            missedFrames: nextMissed,
          });
        }
      }
    }

    // Register new detections as new persistent tracks
    for (let d = 0; d < detections.length; d++) {
      if (matchedDetectionIndices.has(d)) continue;
      const det = detections[d];
      const centroid = computeCentroid(det.bbox);
      const trackId = `TRK-${String(this.nextId++).padStart(3, '0')}`;
      const inZoneIds = zones
        .filter((z) => isBBoxInZone(det.bbox, z))
        .map((z) => z.id);

      const created: TrackedObject = {
        trackId,
        category: det.category,
        confidence: det.confidence,
        bbox: det.bbox,
        centroid,
        groundPoint: computeGroundPoint(det.bbox),
        velocity: { x: 0, y: 0 },
        speedNorm: 0,
        history: [centroid],
        ageFrames: 1,
        missedFrames: 0,
        firstSeenMs: timestampMs,
        lastSeenMs: timestampMs,
        inZoneIds,
      };

      this.tracks.set(trackId, created);
    }

    // Return currently visible tracks (missedFrames === 0)
    return Array.from(this.tracks.values()).filter((t) => t.missedFrames === 0);
  }
}
