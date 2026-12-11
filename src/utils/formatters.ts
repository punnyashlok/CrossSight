import { DataSource, RiskLevel, RoadUserCategory } from '@/src/types';

export const CATEGORY_META: Record<
  RoadUserCategory,
  { label: string; shortLabel: string; color: string; stroke: string; badgeText: string }
> = {
  person: {
    label: 'Pedestrian',
    shortLabel: 'PED',
    color: '#06B6D4',
    stroke: '#22D3EE',
    badgeText: 'Pedestrian',
  },
  motorcycle: {
    label: 'Motorcycle / Two-Wheeler',
    shortLabel: '2W',
    color: '#F59E0B',
    stroke: '#FBBF24',
    badgeText: 'Two-Wheeler',
  },
  bicycle: {
    label: 'Cyclist',
    shortLabel: 'CYC',
    color: '#10B981',
    stroke: '#34D399',
    badgeText: 'Cyclist',
  },
  car: {
    label: 'Car / Light Vehicle',
    shortLabel: 'CAR',
    color: '#38BDF8',
    stroke: '#7DD3FC',
    badgeText: 'Car',
  },
  bus: {
    label: 'Bus',
    shortLabel: 'BUS',
    color: '#818CF8',
    stroke: '#A5B4FC',
    badgeText: 'Bus',
  },
  truck: {
    label: 'Truck / Heavy Vehicle',
    shortLabel: 'TRK',
    color: '#A78BFA',
    stroke: '#C4B5FD',
    badgeText: 'Truck',
  },
};

export const RISK_LEVEL_META: Record<
  RiskLevel,
  { label: string; textClass: string; surfaceClass: string; hex: string }
> = {
  LOW: {
    label: 'Low Visual Risk',
    textClass: 'text-emerald-400',
    surfaceClass: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300',
    hex: '#10B981',
  },
  MEDIUM: {
    label: 'Medium Visual Risk',
    textClass: 'text-amber-400',
    surfaceClass: 'bg-amber-500/10 border-amber-500/30 text-amber-300',
    hex: '#F59E0B',
  },
  HIGH: {
    label: 'High Visual Risk',
    textClass: 'text-red-400',
    surfaceClass: 'bg-red-500/10 border-red-500/30 text-red-300',
    hex: '#EF4444',
  },
};

export function formatSourceLabel(source: DataSource): string {
  switch (source) {
    case 'live_camera':
      return 'Live Camera Inference';
    case 'video_analysis':
      return 'Video Intelligence Lab';
    case 'simulated_demo':
      return 'Simulated Demo Data';
  }
}

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const remSecs = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}.${ms}`;
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const time = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${time}${rand}`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
