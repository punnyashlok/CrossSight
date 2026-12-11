import { IncidentRecord, RiskEvent, SafetyRecommendation } from '@/src/types';

/**
 * Generates explainable, pattern-driven road safety engineering & enforcement
 * recommendations strictly derived from observed risk events and incidents.
 */
export function generateSafetyRecommendations(
  riskEvents: RiskEvent[],
  incidents: IncidentRecord[]
): SafetyRecommendation[] {
  if (riskEvents.length === 0 && incidents.length === 0) {
    return [];
  }

  const recommendations: SafetyRecommendation[] = [];

  // 1. Repeated Crossing-Zone Intrusions
  const crossingEvents = riskEvents.filter(
    (e) => Boolean(e.zoneId) || e.category.toLowerCase().includes('crossing')
  );
  if (crossingEvents.length >= 2) {
    const topZone = crossingEvents.find((e) => e.zoneName)?.zoneName;
    recommendations.push({
      id: 'REC-CROSSING-INTRUSION',
      title: 'Reinforce Pedestrian Crossing Protection & Yield Enforcement',
      priority: crossingEvents.some((e) => e.riskLevel === 'HIGH') ? 'HIGH' : 'MEDIUM',
      category: 'Pedestrian Crossing Safety',
      triggeredByIndicators: [
        `${crossingEvents.length} vehicle crossing-zone intrusion / conflict events recorded`,
        topZone ? `Recurring activity inside "${topZone}"` : 'Simultaneous vehicle-pedestrian zone occupancy',
      ],
      observedCount: crossingEvents.length,
      targetLocationName: crossingEvents[0]?.locationName,
      actions: [
        'Repaint high-visibility thermoplastic zebra crossings and advance stop lines 3m upstream.',
        'Install pedestrian refuge bollards and transverse rumble strips before the crossing.',
        'Deploy peak-hour automated enforcement or signalized pedestrian-only scramble phase.',
      ],
    });
  }

  // 2. Repeated Motorcycle–Pedestrian Conflicts
  const motoPedEvents = riskEvents.filter(
    (e) =>
      e.involvedCategories.includes('motorcycle') &&
      e.involvedCategories.includes('person')
  );
  if (motoPedEvents.length >= 2) {
    recommendations.push({
      id: 'REC-TWO-WHEELER-VRU',
      title: 'Segregate Two-Wheeler Curb Weaving from Pedestrian Flow',
      priority: motoPedEvents.some((e) => e.riskLevel === 'HIGH') ? 'HIGH' : 'MEDIUM',
      category: 'Two-Wheeler & VRU Separation',
      triggeredByIndicators: [
        `${motoPedEvents.length} motorcycle–pedestrian proximity / trajectory convergence events`,
        `Average visual risk score: ${Math.round(
          motoPedEvents.reduce((acc, e) => acc + e.riskScore, 0) / motoPedEvents.length
        )}/100`,
      ],
      observedCount: motoPedEvents.length,
      targetLocationName: motoPedEvents[0]?.locationName,
      actions: [
        'Construct physical curb-edge pedestrian guardrails preventing sidewalk riding.',
        'Channelize left-turning two-wheelers with reflective lane dividers.',
        'Clear visual obstructions (parked vehicles, kiosks) within 15m of pedestrian entry points.',
      ],
    });
  }

  // 3. Night-Time / Low-Light Risk Clustering (20:00 to 05:59)
  const nightEvents = riskEvents.filter((e) => {
    const hour = new Date(e.timestamp).getHours();
    return hour >= 20 || hour < 6;
  });
  if (nightEvents.length >= 2) {
    recommendations.push({
      id: 'REC-NIGHT-VISIBILITY',
      title: 'Upgrade Night-Time Illumination & Retro-Reflective Signage',
      priority: 'MEDIUM',
      category: 'Low-Visibility Infrastructure',
      triggeredByIndicators: [
        `${nightEvents.length} risk events observed between 20:00 and 06:00 hours`,
      ],
      observedCount: nightEvents.length,
      targetLocationName: nightEvents[0]?.locationName,
      actions: [
        'Install overhead LED floodlighting directly above pedestrian crossings.',
        'Add solar-powered amber flashing warning studs and retro-reflective chevron boards.',
        'Trim roadside foliage blocking streetlamp spread at junction approaches.',
      ],
    });
  }

  // 4. High-Risk Location Clustering -> Targeted Road Safety Audit
  const locationCounts = new Map<string, { count: number; high: number; name: string }>();
  for (const ev of riskEvents) {
    if (!ev.locationName) continue;
    const curr = locationCounts.get(ev.locationName) ?? {
      count: 0,
      high: 0,
      name: ev.locationName,
    };
    curr.count += 1;
    if (ev.riskLevel === 'HIGH') curr.high += 1;
    locationCounts.set(ev.locationName, curr);
  }
  for (const inc of incidents) {
    if (!inc.locationName) continue;
    const curr = locationCounts.get(inc.locationName) ?? {
      count: 0,
      high: 0,
      name: inc.locationName,
    };
    if (inc.riskLevel === 'HIGH') curr.high += 1;
    locationCounts.set(inc.locationName, curr);
  }

  const hotspot = Array.from(locationCounts.values()).sort(
    (a, b) => b.high - a.high || b.count - a.count
  )[0];

  if (hotspot && hotspot.high >= 2) {
    recommendations.push({
      id: 'REC-LOCATION-AUDIT',
      title: `Conduct Targeted Road Safety Audit: ${hotspot.name}`,
      priority: 'HIGH',
      category: 'Corridor Engineering Audit',
      triggeredByIndicators: [
        `${hotspot.high} high-risk indicators clustered at ${hotspot.name}`,
        `Total ${hotspot.count} recorded near-miss / conflict observations`,
      ],
      observedCount: hotspot.high,
      targetLocationName: hotspot.name,
      actions: [
        'Perform an IRC-SP:88 compliant Road Safety Audit focusing on turning geometry and speed profiles.',
        'Evaluate speed-table placement and bus-bay setback alignment.',
        'Establish continuous edge-camera monitoring post-intervention to track risk-score trend.',
      ],
    });
  }

  // Fallback general recommendation if events exist without hitting threshold rules
  if (recommendations.length === 0 && riskEvents.length > 0) {
    recommendations.push({
      id: 'REC-BASELINE-CALMING',
      title: 'Maintain Baseline Traffic Calming & Trajectory Monitoring',
      priority: 'LOW',
      category: 'Proactive Monitoring',
      triggeredByIndicators: [
        `${riskEvents.length} visual risk event(s) logged across current observation window`,
      ],
      observedCount: riskEvents.length,
      targetLocationName: riskEvents[0]?.locationName,
      actions: [
        'Continue collecting multi-hour video samples across peak and off-peak intervals.',
        'Verify crossing-zone polygon alignment whenever camera mounting angle changes.',
      ],
    });
  }

  return recommendations;
}
