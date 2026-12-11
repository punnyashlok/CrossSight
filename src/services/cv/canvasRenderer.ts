import { PolygonZone, RiskLevel, TrackedObject, ZoneEvaluation } from '@/src/types';
import { CATEGORY_META, RISK_LEVEL_META } from '@/src/utils/formatters';

export interface ActiveRiskLink {
  trackA: TrackedObject;
  trackB: TrackedObject;
  score: number;
  level: RiskLevel;
  visualTtpSec?: number | null;
}

export interface HeatmapPoint {
  x: number;
  y: number;
  weight: number;
}

/**
 * Renders bounding boxes, category markers, tracking IDs, trajectories,
 * 1.0s predicted velocity vectors, privacy masking shields, crossing zones,
 * conflict hotspots heatmap, and active near-miss links onto the overlay canvas.
 */
export function renderVisionOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  params: {
    tracks: TrackedObject[];
    zones: PolygonZone[];
    zoneEvaluations: ZoneEvaluation[];
    activeLinks: ActiveRiskLink[];
    showTrajectories?: boolean;
    showPredictedVectors?: boolean;
    privacyBlurEnabled?: boolean;
    showHeatmap?: boolean;
    heatmapPoints?: HeatmapPoint[];
  }
): void {
  const {
    tracks,
    zones,
    zoneEvaluations,
    activeLinks,
    showTrajectories = true,
    showPredictedVectors = true,
    privacyBlurEnabled = false,
    showHeatmap = false,
    heatmapPoints = [],
  } = params;

  ctx.clearRect(0, 0, width, height);

  // 0. Optional accumulated spatial conflict heatmap
  if (showHeatmap && heatmapPoints.length > 0) {
    ctx.save();
    for (const pt of heatmapPoints) {
      const cx = pt.x * width;
      const cy = pt.y * height;
      const radius = Math.max(18, width * 0.045);
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
      const alpha = Math.min(0.42, 0.14 + pt.weight * 0.25);
      grad.addColorStop(0, `rgba(239, 68, 68, ${alpha})`);
      grad.addColorStop(0.55, `rgba(245, 158, 11, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 1. Render polygon crossing zones
  for (const zone of zones) {
    if (!zone.enabled || zone.points.length < 3) continue;
    const evaluation = zoneEvaluations.find((e) => e.zone.id === zone.id);

    let strokeColor = '#14B8A6';
    let fillColor = 'rgba(20, 184, 166, 0.10)';
    let statusLabel = `${zone.name} · Clear`;

    if (evaluation?.hasConflict) {
      strokeColor = '#EF4444';
      fillColor = 'rgba(239, 68, 68, 0.24)';
      statusLabel = `${zone.name} · CONFLICT`;
    } else if (evaluation?.hasVehicleIntrusion) {
      strokeColor = '#F59E0B';
      fillColor = 'rgba(245, 158, 11, 0.20)';
      statusLabel = `${zone.name} · Vehicle Intrusion`;
    } else if (evaluation?.hasPedestrian) {
      strokeColor = '#10B981';
      fillColor = 'rgba(16, 185, 129, 0.16)';
      statusLabel = `${zone.name} · Pedestrian Present`;
    }

    ctx.save();
    ctx.beginPath();
    zone.points.forEach((pt, idx) => {
      const px = pt.x * width;
      const py = pt.y * height;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();

    ctx.lineWidth = evaluation?.hasConflict ? 2.5 : 1.75;
    ctx.setLineDash(evaluation?.hasConflict ? [] : [8, 5]);
    ctx.strokeStyle = strokeColor;
    ctx.stroke();

    const anchorX = Math.max(8, Math.min(width - 220, zone.points[0].x * width));
    const anchorY = Math.max(22, zone.points[0].y * height - 8);
    ctx.font = '600 11px "JetBrains Mono", monospace';
    const textW = ctx.measureText(statusLabel).width;
    ctx.fillStyle = 'rgba(12, 13, 16, 0.88)';
    ctx.fillRect(anchorX, anchorY - 14, textW + 12, 18);
    ctx.fillStyle = strokeColor;
    ctx.fillText(statusLabel, anchorX + 6, anchorY - 1);
    ctx.restore();
  }

  // 2. Render active conflict links with Visual TTP proxy
  for (const link of activeLinks) {
    const ax = link.trackA.centroid.x * width;
    const ay = link.trackA.centroid.y * height;
    const bx = link.trackB.centroid.x * width;
    const by = link.trackB.centroid.y * height;
    const color = RISK_LEVEL_META[link.level].hex;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.strokeStyle = color;
    ctx.lineWidth = link.level === 'HIGH' ? 2.5 : 1.75;
    ctx.setLineDash([5, 4]);
    ctx.stroke();

    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const ttpSuffix =
      link.visualTtpSec !== undefined && link.visualTtpSec !== null
        ? ` · ~${link.visualTtpSec}s`
        : '';
    const label = `${link.level} ${link.score}${ttpSuffix}`;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(12, 13, 16, 0.92)';
    ctx.fillRect(mx - tw / 2 - 6, my - 10, tw + 12, 18);
    ctx.strokeStyle = color;
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.strokeRect(mx - tw / 2 - 6, my - 10, tw + 12, 18);
    ctx.fillStyle = color;
    ctx.fillText(label, mx - tw / 2, my + 3);
    ctx.restore();
  }

  // 3. Render tracked road users, privacy shields, trails, and 1.0s predicted vectors
  for (const track of tracks) {
    const meta = CATEGORY_META[track.category];
    const x = track.bbox.x * width;
    const y = track.bbox.y * height;
    const w = track.bbox.width * width;
    const h = track.bbox.height * height;

    // Privacy Masking: mask pedestrian head region (top 24%) or vehicle plate band (bottom 22%)
    if (privacyBlurEnabled) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 22, 27, 0.86)';
      if (track.category === 'person') {
        const maskH = Math.max(6, h * 0.24);
        ctx.fillRect(x + w * 0.15, y + 2, w * 0.7, maskH);
      } else if (['car', 'bus', 'truck', 'motorcycle'].includes(track.category)) {
        const maskH = Math.max(5, h * 0.18);
        ctx.fillRect(x + w * 0.25, y + h - maskH - 2, w * 0.5, maskH);
      }
      ctx.restore();
    }

    // Past trajectory trail
    if (showTrajectories && track.history.length > 1) {
      ctx.save();
      ctx.beginPath();
      track.history.forEach((pt, idx) => {
        const px = pt.x * width;
        const py = pt.y * height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = `${meta.color}99`;
      ctx.lineWidth = 1.75;
      ctx.stroke();
      ctx.restore();
    }

    // Proactive 1.0s forward predicted vector arrow
    if (showPredictedVectors && track.speedNorm > 0.015) {
      const cx = track.centroid.x * width;
      const cy = track.centroid.y * height;
      const px = Math.max(4, Math.min(width - 4, (track.centroid.x + track.velocity.x * 1.0) * width));
      const py = Math.max(4, Math.min(height - 4, (track.centroid.y + track.velocity.y * 1.0) * height));
      const angle = Math.atan2(py - cy, px - cx);
      const headLen = 7;

      ctx.save();
      ctx.strokeStyle = meta.stroke;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - headLen * Math.cos(angle - Math.PI / 6), py - headLen * Math.sin(angle - Math.PI / 6));
      ctx.moveTo(px, py);
      ctx.lineTo(px - headLen * Math.cos(angle + Math.PI / 6), py - headLen * Math.sin(angle + Math.PI / 6));
      ctx.stroke();
      ctx.restore();
    }

    // Bounding box
    ctx.save();
    ctx.strokeStyle = meta.stroke;
    ctx.lineWidth = track.category === 'person' || track.category === 'motorcycle' ? 2 : 1.5;
    if (track.category === 'motorcycle') {
      ctx.setLineDash([6, 3]);
    }
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    if (track.category === 'person' || track.category === 'motorcycle') {
      const tick = Math.min(10, w * 0.25, h * 0.25);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + tick);
      ctx.lineTo(x, y);
      ctx.lineTo(x + tick, y);
      ctx.moveTo(x + w - tick, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + tick);
      ctx.moveTo(x, y + h - tick);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + tick, y + h);
      ctx.moveTo(x + w - tick, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - tick);
      ctx.stroke();
    }

    const confPct = Math.round(track.confidence * 100);
    const label = `${track.trackId} ${meta.shortLabel} ${confPct}%`;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    const labelY = y > 20 ? y - 18 : y + 2;
    ctx.fillStyle = 'rgba(12, 13, 16, 0.90)';
    ctx.fillRect(x, labelY, tw + 10, 17);
    ctx.fillStyle = meta.stroke;
    ctx.fillText(label, x + 5, labelY + 12);

    ctx.beginPath();
    ctx.arc(track.groundPoint.x * width, track.groundPoint.y * height, 3, 0, Math.PI * 2);
    ctx.fillStyle = meta.stroke;
    ctx.fill();
    ctx.restore();
  }
}
