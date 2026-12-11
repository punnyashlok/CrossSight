export type RoadUserCategory =
  | 'person'
  | 'motorcycle'
  | 'car'
  | 'bus'
  | 'truck'
  | 'bicycle';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type IncidentStatus =
  | 'New'
  | 'Under Review'
  | 'Verified'
  | 'Resolved'
  | 'False Positive';

export type DataSource = 'live_camera' | 'video_analysis' | 'simulated_demo';

export type NavModuleId =
  | 'command-center'
  | 'live-monitoring'
  | 'video-intelligence'
  | 'near-miss'
  | 'pedestrian-safety'
  | 'risk-map'
  | 'incidents'
  | 'analytics'
  | 'settings'
  | 'about';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export type RiskSensitivity = 'low' | 'balanced' | 'high';

export type DatasetFilterMode = 'all' | 'real_only' | 'demo_only';

export interface BoundingBox {
  /** Normalized [0..1] x origin */
  x: number;
  /** Normalized [0..1] y origin */
  y: number;
  /** Normalized [0..1] width */
  width: number;
  /** Normalized [0..1] height */
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface RawDetection {
  category: RoadUserCategory;
  rawLabel: string;
  confidence: number;
  bbox: BoundingBox;
  timestampMs: number;
}

export interface TrackedObject {
  trackId: string;
  category: RoadUserCategory;
  confidence: number;
  bbox: BoundingBox;
  centroid: Point2D;
  groundPoint: Point2D;
  velocity: Point2D; // normalized units per second
  speedNorm: number; // scalar normalized speed
  history: Point2D[];
  ageFrames: number;
  missedFrames: number;
  firstSeenMs: number;
  lastSeenMs: number;
  inZoneIds: string[];
}

export interface PolygonZone {
  id: string;
  name: string;
  locationId?: string;
  zoneType: 'pedestrian_crossing' | 'school_zone' | 'blind_junction';
  points: Point2D[]; // normalized 0..1 coordinates
  enabled: boolean;
  createdAt: string;
}

export interface RiskIndicatorBreakdown {
  proximityScore: number; // 0..30
  trajectoryScore: number; // 0..25
  zoneIntrusionScore: number; // 0..25
  persistenceScore: number; // 0..20
}

export interface RiskEvent {
  id: string;
  sessionId: string;
  timestamp: string; // ISO string
  frameTimeSec: number;
  riskScore: number; // 0..100 visual risk indicator
  riskLevel: RiskLevel;
  category: string;
  involvedTrackIds: string[];
  involvedCategories: RoadUserCategory[];
  reason: string;
  indicators: RiskIndicatorBreakdown;
  zoneId?: string;
  zoneName?: string;
  locationId?: string;
  locationName?: string;
  source: DataSource;
  frameThumbnailDataUrl?: string;
  recommendedIntervention: string;
  durationSec: number;
  /** Uncalibrated 2D image-plane Time-to-Proximity proxy in seconds (null if diverging) */
  visualTtpSec?: number | null;
}

export interface IncidentRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  riskEventId?: string;
  category: string;
  riskLevel: RiskLevel;
  riskScore: number;
  involvedRoadUsers: RoadUserCategory[];
  involvedTrackIds: string[];
  detectionEvidence: string;
  videoTimestampSec: number;
  frameThumbnailDataUrl?: string;
  locationId?: string;
  locationName?: string;
  coordinates?: { lat: number; lng: number } | null;
  recommendedAction: string;
  status: IncidentStatus;
  source: DataSource;
  isHumanVerified: boolean;
  remarks: string;
}

export interface MonitoredLocation {
  id: string;
  name: string;
  city: string;
  roadType: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
  isDemo?: boolean;
}

export interface AnalysisSession {
  id: string;
  name: string;
  source: DataSource;
  startedAt: string;
  endedAt?: string;
  durationSec: number;
  framesProcessed: number;
  totalDetections: number;
  pedestriansCount: number;
  twoWheelersCount: number;
  vehiclesCount: number;
  cyclistsCount: number;
  crossingViolationsCount: number;
  riskEventsCount: number;
  highRiskCount: number;
  averageRiskScore: number;
  locationId?: string;
  locationName?: string;
}

export interface AppSettings {
  confidenceThreshold: number; // 0.25 .. 0.85
  riskSensitivity: RiskSensitivity;
  frameIntervalMs: number; // 100 .. 1000
  selectedCameraId: string;
  enabledCategories: Record<RoadUserCategory, boolean>;
  dataRetentionDays: number;
  theme: 'dark' | 'light';
  demoModeEnabled: boolean;
  activeLocationId: string;
  defaultExportFormat: 'json' | 'csv';
  privacyBlurEnabled: boolean;
  showPredictedVectors: boolean;
  showHeatmap: boolean;
}

export interface SafetyRecommendation {
  id: string;
  title: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  category: string;
  triggeredByIndicators: string[];
  observedCount: number;
  targetLocationName?: string;
  actions: string[];
}

export interface AppNotification {
  id: string;
  timestamp: string;
  title: string;
  message: string;
  level: RiskLevel | 'info';
  module: NavModuleId;
  read: boolean;
}

export interface ZoneEvaluation {
  zone: PolygonZone;
  pedestriansInside: TrackedObject[];
  vehiclesInside: TrackedObject[];
  hasPedestrian: boolean;
  hasVehicleIntrusion: boolean;
  hasConflict: boolean;
}
