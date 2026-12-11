import { BoundingBox, Point2D, PolygonZone, TrackedObject, ZoneEvaluation } from '@/src/types';

/**
 * Standard ray-casting point-in-polygon test using normalized [0..1] coordinates.
 */
export function isPointInPolygon(point: Point2D, polygon: Point2D[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Checks whether a tracked road user's ground-contact footprint or lower bounding edge
 * enters a polygon zone. Checking bottom-center + lower-left/right corners reduces
 * false positives from tall upper-body boxes above the road plane.
 */
export function isBBoxInZone(bbox: BoundingBox, zone: PolygonZone): boolean {
  if (!zone.enabled || zone.points.length < 3) return false;

  const bottomCenter: Point2D = {
    x: bbox.x + bbox.width * 0.5,
    y: bbox.y + bbox.height * 0.92,
  };
  const bottomLeft: Point2D = {
    x: bbox.x + bbox.width * 0.2,
    y: bbox.y + bbox.height * 0.92,
  };
  const bottomRight: Point2D = {
    x: bbox.x + bbox.width * 0.8,
    y: bbox.y + bbox.height * 0.92,
  };
  const center: Point2D = {
    x: bbox.x + bbox.width * 0.5,
    y: bbox.y + bbox.height * 0.55,
  };

  return (
    isPointInPolygon(bottomCenter, zone.points) ||
    isPointInPolygon(bottomLeft, zone.points) ||
    isPointInPolygon(bottomRight, zone.points) ||
    isPointInPolygon(center, zone.points)
  );
}

/**
 * Evaluates all enabled crossing zones against the current frame's tracked objects.
 */
export function evaluateZones(
  tracks: TrackedObject[],
  zones: PolygonZone[]
): ZoneEvaluation[] {
  return zones
    .filter((z) => z.enabled && z.points.length >= 3)
    .map((zone) => {
      const pedestriansInside: TrackedObject[] = [];
      const vehiclesInside: TrackedObject[] = [];

      for (const track of tracks) {
        if (isBBoxInZone(track.bbox, zone)) {
          if (track.category === 'person') {
            pedestriansInside.push(track);
          } else {
            vehiclesInside.push(track);
          }
        }
      }

      const hasPedestrian = pedestriansInside.length > 0;
      const hasVehicleIntrusion = vehiclesInside.length > 0;

      return {
        zone,
        pedestriansInside,
        vehiclesInside,
        hasPedestrian,
        hasVehicleIntrusion,
        hasConflict: hasPedestrian && hasVehicleIntrusion,
      };
    });
}
