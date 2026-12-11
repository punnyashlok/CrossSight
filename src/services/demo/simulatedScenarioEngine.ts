import { RawDetection, RoadUserCategory } from '@/src/types';

export type DemoScenarioId = 'urban_crossing' | 'school_zone' | 'night_market';

export const DEMO_SCENARIOS: Array<{
  id: DemoScenarioId;
  label: string;
  description: string;
}> = [
  {
    id: 'urban_crossing',
    label: 'Urban Zebra Crossing',
    description: 'Two-wheelers weaving past pedestrians on a busy arterial crossing.',
  },
  {
    id: 'school_zone',
    label: 'School Dispersal Surge',
    description: 'High pedestrian density with cyclists and buses near a school gate.',
  },
  {
    id: 'night_market',
    label: 'Night Market Corridor',
    description: 'Low-visibility evening stretch with delivery two-wheelers and shoppers.',
  },
];

interface SimActor {
  id: string;
  category: RoadUserCategory;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

/**
 * Deterministic Indian urban road intersection simulator for Demonstration Mode.
 * Strictly separated from the COCO-SSD TensorFlow.js inference engine.
 */
export class SimulatedRoadScenario {
  private simTimeSec = 0;
  private scenario: DemoScenarioId = 'urban_crossing';

  public setScenario(id: DemoScenarioId): void {
    this.scenario = id;
    this.simTimeSec = 0;
  }

  public getScenario(): DemoScenarioId {
    return this.scenario;
  }

  public reset(): void {
    this.simTimeSec = 0;
  }

  public step(dtSec: number): { timeSec: number; detections: RawDetection[]; actors: SimActor[] } {
    this.simTimeSec = (this.simTimeSec + dtSec) % 16;
    const t = this.simTimeSec;

    let actors: SimActor[] = [];

    if (this.scenario === 'urban_crossing') {
      actors = [
        {
          id: 'ped-1',
          category: 'person',
          x: 0.14 + ((t * 0.055) % 0.72),
          y: 0.65,
          w: 0.045,
          h: 0.12,
          vx: 0.055,
          vy: 0,
        },
        {
          id: 'ped-2',
          category: 'person',
          x: 0.82 - ((t * 0.04) % 0.65),
          y: 0.72,
          w: 0.042,
          h: 0.115,
          vx: -0.04,
          vy: 0,
        },
        {
          id: 'moto-1',
          category: 'motorcycle',
          x: 0.36 + Math.sin(t * 0.9) * 0.07,
          y: ((t * 0.13) % 1.15) - 0.12,
          w: 0.065,
          h: 0.11,
          vx: Math.cos(t * 0.9) * 0.06,
          vy: 0.13,
        },
        {
          id: 'moto-2',
          category: 'motorcycle',
          x: 0.63 + Math.cos(t * 0.7) * 0.03,
          y: 1.05 - ((t * 0.105) % 1.18),
          w: 0.06,
          h: 0.105,
          vx: -Math.sin(t * 0.7) * 0.02,
          vy: -0.105,
        },
        {
          id: 'car-1',
          category: 'car',
          x: 0.51,
          y: (((t + 4.5) * 0.085) % 1.25) - 0.18,
          w: 0.12,
          h: 0.18,
          vx: 0,
          vy: 0.085,
        },
        {
          id: 'cyc-1',
          category: 'bicycle',
          x: 0.19,
          y: (((t + 2) * 0.075) % 1.15) - 0.1,
          w: 0.055,
          h: 0.1,
          vx: 0,
          vy: 0.075,
        },
        {
          id: 'bus-1',
          category: 'bus',
          x: 0.72,
          y: 1.15 - (((t + 6) * 0.065) % 1.35),
          w: 0.15,
          h: 0.25,
          vx: 0,
          vy: -0.065,
        },
      ];
    } else if (this.scenario === 'school_zone') {
      actors = [
        {
          id: 'stu-1',
          category: 'person',
          x: 0.12 + ((t * 0.048) % 0.74),
          y: 0.63,
          w: 0.04,
          h: 0.11,
          vx: 0.048,
          vy: 0,
        },
        {
          id: 'stu-2',
          category: 'person',
          x: 0.18 + ((t * 0.042) % 0.68),
          y: 0.71,
          w: 0.04,
          h: 0.11,
          vx: 0.042,
          vy: 0,
        },
        {
          id: 'stu-3',
          category: 'person',
          x: 0.82 - ((t * 0.052) % 0.7),
          y: 0.68,
          w: 0.04,
          h: 0.11,
          vx: -0.052,
          vy: 0,
        },
        {
          id: 'cyc-school',
          category: 'bicycle',
          x: 0.24 + Math.sin(t * 0.5) * 0.04,
          y: ((t * 0.09) % 1.15) - 0.1,
          w: 0.055,
          h: 0.1,
          vx: 0.02,
          vy: 0.09,
        },
        {
          id: 'moto-school',
          category: 'motorcycle',
          x: 0.34,
          y: ((t * 0.145) % 1.18) - 0.12,
          w: 0.062,
          h: 0.105,
          vx: 0,
          vy: 0.145,
        },
        {
          id: 'bus-school',
          category: 'bus',
          x: 0.54,
          y: 1.15 - (((t + 3) * 0.075) % 1.35),
          w: 0.15,
          h: 0.24,
          vx: 0,
          vy: -0.075,
        },
      ];
    } else {
      // night_market
      actors = [
        {
          id: 'shop-1',
          category: 'person',
          x: 0.22 + Math.sin(t * 0.6) * 0.12,
          y: 0.66,
          w: 0.044,
          h: 0.12,
          vx: Math.cos(t * 0.6) * 0.07,
          vy: 0,
        },
        {
          id: 'shop-2',
          category: 'person',
          x: 0.74 - ((t * 0.045) % 0.58),
          y: 0.73,
          w: 0.044,
          h: 0.12,
          vx: -0.045,
          vy: 0,
        },
        {
          id: 'deliv-1',
          category: 'motorcycle',
          x: 0.28 + Math.cos(t * 1.1) * 0.08,
          y: ((t * 0.15) % 1.15) - 0.1,
          w: 0.065,
          h: 0.11,
          vx: -Math.sin(t * 1.1) * 0.08,
          vy: 0.15,
        },
        {
          id: 'deliv-2',
          category: 'motorcycle',
          x: 0.66,
          y: 1.05 - ((t * 0.12) % 1.18),
          w: 0.065,
          h: 0.11,
          vx: 0,
          vy: -0.12,
        },
        {
          id: 'car-night',
          category: 'car',
          x: 0.45,
          y: (((t + 5) * 0.095) % 1.25) - 0.16,
          w: 0.12,
          h: 0.18,
          vx: 0,
          vy: 0.095,
        },
      ];
    }

    const nowMs = Date.now();
    const detections: RawDetection[] = actors
      .filter((a) => a.y > -0.05 && a.y < 0.98)
      .map((a) => ({
        category: a.category,
        rawLabel: a.category,
        confidence: this.scenario === 'night_market' ? 0.81 : 0.91,
        bbox: {
          x: Math.max(0.01, Math.min(0.95, a.x)),
          y: Math.max(0.01, Math.min(0.95, a.y)),
          width: a.w,
          height: a.h,
        },
        timestampMs: nowMs,
      }));

    return { timeSec: t, detections, actors };
  }

  public drawScene(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    actors: SimActor[]
  ): void {
    const isNight = this.scenario === 'night_market';

    // Road asphalt
    ctx.fillStyle = isNight ? '#0B0D12' : '#181A20';
    ctx.fillRect(0, 0, width, height);

    // Sidewalks
    ctx.fillStyle = isNight ? '#141720' : '#23262F';
    ctx.fillRect(0, 0, width * 0.1, height);
    ctx.fillRect(width * 0.9, 0, width * 0.1, height);

    // Curb lines
    ctx.strokeStyle = isNight ? '#3F3F46' : '#52525B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(width * 0.1, 0);
    ctx.lineTo(width * 0.1, height);
    ctx.moveTo(width * 0.9, 0);
    ctx.lineTo(width * 0.9, height);
    ctx.stroke();

    // Center divider
    ctx.strokeStyle = isNight ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.setLineDash([22, 18]);
    ctx.beginPath();
    ctx.moveTo(width * 0.48, 0);
    ctx.lineTo(width * 0.48, height);
    ctx.stroke();
    ctx.setLineDash([]);

    // Zebra crossing stripes
    ctx.fillStyle = isNight ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.24)';
    const stripeCount = 9;
    const startX = width * 0.14;
    const endX = width * 0.86;
    const step = (endX - startX) / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillRect(startX + i * step + 4, height * 0.64, step * 0.56, height * 0.20);
    }

    // Draw actors
    for (const a of actors) {
      if (a.y < -0.15 || a.y > 1.05) continue;
      const x = a.x * width;
      const y = a.y * height;
      const w = a.w * width;
      const h = a.h * height;

      ctx.save();
      if (isNight && a.category !== 'person') {
        // Subtle headlight cone in night market scenario
        const dir = a.vy >= 0 ? 1 : -1;
        const beamY = dir > 0 ? y + h : y;
        const grad = ctx.createLinearGradient(x + w / 2, beamY, x + w / 2, beamY + dir * 75);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.24)');
        grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.2, beamY);
        ctx.lineTo(x + w * 0.8, beamY);
        ctx.lineTo(x + w * 1.3, beamY + dir * 75);
        ctx.lineTo(x - w * 0.3, beamY + dir * 75);
        ctx.closePath();
        ctx.fill();
      }

      if (a.category === 'person') {
        ctx.fillStyle = '#0D9488';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h * 0.55, w * 0.38, h * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E4E4E7';
        ctx.beginPath();
        ctx.arc(x + w / 2, y + h * 0.32, w * 0.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (a.category === 'motorcycle' || a.category === 'bicycle') {
        ctx.fillStyle = a.category === 'motorcycle' ? '#D97706' : '#059669';
        ctx.fillRect(x + w * 0.25, y + h * 0.08, w * 0.5, h * 0.84);
        ctx.fillStyle = '#FAFAFA';
        ctx.beginPath();
        ctx.arc(x + w * 0.5, y + h * 0.42, w * 0.22, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = a.category === 'bus' ? '#4F46E5' : '#27272A';
        ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
        ctx.fillStyle = '#A1A1AA';
        ctx.fillRect(x + w * 0.14, y + h * 0.18, w * 0.72, h * 0.22);
      }
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    const tag =
      this.scenario === 'school_zone'
        ? 'SIMULATED SCHOOL ZONE — DEMO DATA'
        : this.scenario === 'night_market'
        ? 'SIMULATED NIGHT MARKET — DEMO DATA'
        : 'SIMULATED URBAN CROSSING — DEMO DATA';
    ctx.fillText(tag, 14, 24);
  }
}
