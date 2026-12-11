import {
  AnalysisSession,
  DatasetFilterMode,
  IncidentRecord,
  RiskEvent,
  RiskLevel,
} from '@/src/types';

export function filterByDatasetMode<T extends { source: string }>(
  items: T[],
  mode: DatasetFilterMode
): T[] {
  if (mode === 'real_only') {
    return items.filter((i) => i.source !== 'simulated_demo');
  }
  if (mode === 'demo_only') {
    return items.filter((i) => i.source === 'simulated_demo');
  }
  return items;
}

export interface DashboardSummary {
  totalVideosAnalysed: number;
  totalObjectsDetected: number;
  pedestriansDetected: number;
  twoWheelersDetected: number;
  riskEventsIdentified: number;
  highRiskIncidents: number;
  averageRiskScore: number;
  crossingViolations: number;
}

export function computeDashboardSummary(
  sessions: AnalysisSession[],
  riskEvents: RiskEvent[],
  incidents: IncidentRecord[]
): DashboardSummary {
  const totalVideosAnalysed = sessions.length;
  const totalObjectsDetected = sessions.reduce((s, x) => s + x.totalDetections, 0);
  const pedestriansDetected = sessions.reduce((s, x) => s + x.pedestriansCount, 0);
  const twoWheelersDetected = sessions.reduce((s, x) => s + x.twoWheelersCount, 0);
  const crossingViolations = sessions.reduce((s, x) => s + x.crossingViolationsCount, 0);
  const riskEventsIdentified = riskEvents.length;

  const highRiskFromEvents = riskEvents.filter((r) => r.riskLevel === 'HIGH').length;
  const highRiskFromIncidents = incidents.filter((i) => i.riskLevel === 'HIGH').length;
  const highRiskIncidents = Math.max(highRiskFromEvents, highRiskFromIncidents);

  const averageRiskScore =
    riskEvents.length > 0
      ? Math.round(riskEvents.reduce((s, r) => s + r.riskScore, 0) / riskEvents.length)
      : 0;

  return {
    totalVideosAnalysed,
    totalObjectsDetected,
    pedestriansDetected,
    twoWheelersDetected,
    riskEventsIdentified,
    highRiskIncidents,
    averageRiskScore,
    crossingViolations,
  };
}

export function buildRiskDistribution(riskEvents: RiskEvent[]) {
  const counts: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  for (const ev of riskEvents) {
    counts[ev.riskLevel] = (counts[ev.riskLevel] || 0) + 1;
  }
  return [
    { name: 'Low', level: 'LOW', value: counts.LOW, fill: '#10B981' },
    { name: 'Medium', level: 'MEDIUM', value: counts.MEDIUM, fill: '#F59E0B' },
    { name: 'High', level: 'HIGH', value: counts.HIGH, fill: '#EF4444' },
  ];
}

export function buildRoadUserDistribution(sessions: AnalysisSession[]) {
  const pedestrians = sessions.reduce((s, x) => s + x.pedestriansCount, 0);
  const twoWheelers = sessions.reduce((s, x) => s + x.twoWheelersCount, 0);
  const vehicles = sessions.reduce((s, x) => s + x.vehiclesCount, 0);
  const cyclists = sessions.reduce((s, x) => s + x.cyclistsCount, 0);

  return [
    { name: 'Two-Wheelers', count: twoWheelers, fill: '#F59E0B' },
    { name: 'Pedestrians', count: pedestrians, fill: '#06B6D4' },
    { name: 'Cars / Heavy', count: vehicles, fill: '#38BDF8' },
    { name: 'Cyclists', count: cyclists, fill: '#10B981' },
  ];
}

export function buildTimeTrendSeries(riskEvents: RiskEvent[]) {
  const buckets = new Map<
    string,
    { label: string; high: number; medium: number; low: number; total: number }
  >();

  const sorted = [...riskEvents].sort(
    (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)
  );

  for (const ev of sorted) {
    const d = new Date(ev.timestamp);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const entry = buckets.get(key) ?? { label, high: 0, medium: 0, low: 0, total: 0 };
    entry.total += 1;
    if (ev.riskLevel === 'HIGH') entry.high += 1;
    else if (ev.riskLevel === 'MEDIUM') entry.medium += 1;
    else entry.low += 1;
    buckets.set(key, entry);
  }

  return Array.from(buckets.values());
}

export function buildHourlyRiskDistribution(riskEvents: RiskEvent[]) {
  const hours = Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, '0')}:00`,
    events: 0,
    highRisk: 0,
  }));

  for (const ev of riskEvents) {
    const h = new Date(ev.timestamp).getHours();
    if (h >= 0 && h < 24) {
      hours[h].events += 1;
      if (ev.riskLevel === 'HIGH') hours[h].highRisk += 1;
    }
  }
  return hours;
}

export function buildLocationTrendSeries(riskEvents: RiskEvent[], incidents: IncidentRecord[]) {
  const map = new Map<
    string,
    { location: string; events: number; highRisk: number; crossingViolations: number }
  >();

  for (const ev of riskEvents) {
    const loc = ev.locationName || 'Location Unavailable';
    const curr = map.get(loc) ?? {
      location: loc,
      events: 0,
      highRisk: 0,
      crossingViolations: 0,
    };
    curr.events += 1;
    if (ev.riskLevel === 'HIGH') curr.highRisk += 1;
    if (ev.zoneId || ev.category.toLowerCase().includes('crossing')) {
      curr.crossingViolations += 1;
    }
    map.set(loc, curr);
  }

  for (const inc of incidents) {
    const loc = inc.locationName || 'Location Unavailable';
    if (!map.has(loc)) {
      map.set(loc, {
        location: loc,
        events: 1,
        highRisk: inc.riskLevel === 'HIGH' ? 1 : 0,
        crossingViolations: inc.category.toLowerCase().includes('crossing') ? 1 : 0,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.events - a.events);
}

export function buildInteractionPairBreakdown(riskEvents: RiskEvent[]) {
  const buckets = new Map<
    string,
    { pair: string; events: number; highRisk: number; totalScore: number }
  >();

  const classifyPair = (ev: RiskEvent): string => {
    const cats = ev.involvedCategories;
    if (cats.includes('motorcycle') && cats.includes('person')) return '2-Wheeler ↔ Pedestrian';
    if (cats.includes('person') && cats.some((c) => ['car', 'bus', 'truck'].includes(c))) {
      return 'Car/Heavy ↔ Pedestrian';
    }
    if (cats.includes('bicycle')) return 'Vehicle ↔ Cyclist';
    if (cats.includes('motorcycle')) return '2-Wheeler ↔ Vehicle';
    return 'Crossing / Other';
  };

  for (const ev of riskEvents) {
    const key = classifyPair(ev);
    const cur = buckets.get(key) ?? { pair: key, events: 0, highRisk: 0, totalScore: 0 };
    cur.events += 1;
    cur.totalScore += ev.riskScore;
    if (ev.riskLevel === 'HIGH') cur.highRisk += 1;
    buckets.set(key, cur);
  }

  return Array.from(buckets.values())
    .map((b) => ({
      pair: b.pair,
      events: b.events,
      highRisk: b.highRisk,
      avgScore: b.events > 0 ? Math.round(b.totalScore / b.events) : 0,
    }))
    .sort((a, b) => b.events - a.events);
}
