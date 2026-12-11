import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AnalysisSession,
  AppNotification,
  AppSettings,
  DatasetFilterMode,
  IncidentRecord,
  IncidentStatus,
  ModelStatus,
  MonitoredLocation,
  NavModuleId,
  PolygonZone,
  RiskEvent,
} from '@/src/types';
import { cocoDetector } from '@/src/services/cv/cocoDetector';
import {
  DEFAULT_LOCATIONS,
  DEFAULT_SETTINGS,
  DEFAULT_ZONES,
} from '@/src/services/demo/demoSeedData';
import {
  clearRealRecords,
  loadPersistedState,
  PersistedDatabase,
  resetDemoRecords,
  savePersistedState,
} from '@/src/services/storage/persistence';
import { generateId } from '@/src/utils/formatters';

interface RakshaContextValue {
  hydrated: boolean;
  activeModule: NavModuleId;
  setActiveModule: (id: NavModuleId) => void;
  datasetFilter: DatasetFilterMode;
  setDatasetFilter: (mode: DatasetFilterMode) => void;

  // Persisted collections
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  locations: MonitoredLocation[];
  addLocation: (loc: Omit<MonitoredLocation, 'id'>) => MonitoredLocation;
  deleteLocation: (id: string) => void;
  zones: PolygonZone[];
  addZone: (zone: Omit<PolygonZone, 'id' | 'createdAt'>) => PolygonZone;
  updateZone: (id: string, patch: Partial<PolygonZone>) => void;
  deleteZone: (id: string) => void;
  sessions: AnalysisSession[];
  addSession: (session: AnalysisSession) => void;
  updateSession: (id: string, patch: Partial<AnalysisSession>) => void;
  riskEvents: RiskEvent[];
  addRiskEvents: (events: RiskEvent[]) => void;
  incidents: IncidentRecord[];
  createIncidentFromRiskEvent: (event: RiskEvent) => IncidentRecord;
  updateIncident: (id: string, patch: Partial<IncidentRecord>) => void;
  deleteIncident: (id: string) => void;

  // Data management
  handleResetDemoData: () => void;
  handleClearRealData: () => void;

  // CV Model status
  modelStatus: ModelStatus;
  modelBackend: string;
  modelError: string | null;
  loadCvModel: () => Promise<boolean>;

  // Live monitoring global state indicator
  isLiveCameraActive: boolean;
  setIsLiveCameraActive: (active: boolean) => void;

  // Global notification center
  notifications: AppNotification[];
  pushNotification: (n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;

  // Cross-module focus helpers
  selectedRiskEventId: string | null;
  setSelectedRiskEventId: (id: string | null) => void;
}

const RakshaContext = createContext<RakshaContextValue | null>(null);

export const RakshaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [activeModule, setActiveModule] = useState<NavModuleId>('command-center');
  const [datasetFilter, setDatasetFilter] = useState<DatasetFilterMode>('all');

  const [db, setDb] = useState<PersistedDatabase>({
    settings: DEFAULT_SETTINGS,
    locations: DEFAULT_LOCATIONS,
    zones: DEFAULT_ZONES,
    sessions: [],
    riskEvents: [],
    incidents: [],
  });

  const [modelState, setModelState] = useState(cocoDetector.getState());
  const [isLiveCameraActive, setIsLiveCameraActive] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [selectedRiskEventId, setSelectedRiskEventId] = useState<string | null>(null);

  // Hydrate from IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    loadPersistedState().then((loaded) => {
      if (!active) return;
      setDb(loaded);
      setDatasetFilter(loaded.settings.demoModeEnabled ? 'all' : 'real_only');
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') {
      root.classList.add('dark');
      document.body.className =
        'bg-[#0C0D10] text-zinc-100 antialiased selection:bg-teal-500/25 selection:text-teal-100';
    } else {
      root.classList.remove('dark');
      document.body.className =
        'bg-[#F7F8FA] text-zinc-900 antialiased selection:bg-teal-500/20 selection:text-zinc-900';
    }
  }, [db.settings.theme]);

  // Persist on changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      savePersistedState(db);
    }, 200);
    return () => clearTimeout(timer);
  }, [db, hydrated]);

  // Subscribe to COCO-SSD detector state
  useEffect(() => {
    return cocoDetector.subscribe(() => {
      setModelState(cocoDetector.getState());
    });
  }, []);

  const loadCvModel = useCallback(async () => {
    return cocoDetector.ensureLoaded();
  }, []);

  const pushNotification = useCallback(
    (n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
      const entry: AppNotification = {
        ...n,
        id: generateId('NTF'),
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [entry, ...prev].slice(0, 40));
    },
    []
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setDb((prev) => {
      const nextSettings = { ...prev.settings, ...patch };
      return { ...prev, settings: nextSettings };
    });
    if (typeof patch.demoModeEnabled === 'boolean') {
      setDatasetFilter(patch.demoModeEnabled ? 'all' : 'real_only');
    }
  }, []);

  const addLocation = useCallback(
    (loc: Omit<MonitoredLocation, 'id'>): MonitoredLocation => {
      const created: MonitoredLocation = { ...loc, id: generateId('LOC') };
      setDb((prev) => ({ ...prev, locations: [created, ...prev.locations] }));
      return created;
    },
    []
  );

  const deleteLocation = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      locations: prev.locations.filter((l) => l.id !== id),
      settings:
        prev.settings.activeLocationId === id
          ? { ...prev.settings, activeLocationId: prev.locations[0]?.id || 'LOC-UNMAPPED' }
          : prev.settings,
    }));
  }, []);

  const addZone = useCallback(
    (zone: Omit<PolygonZone, 'id' | 'createdAt'>): PolygonZone => {
      const created: PolygonZone = {
        ...zone,
        id: generateId('ZONE'),
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({ ...prev, zones: [...prev.zones, created] }));
      return created;
    },
    []
  );

  const updateZone = useCallback((id: string, patch: Partial<PolygonZone>) => {
    setDb((prev) => ({
      ...prev,
      zones: prev.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
    }));
  }, []);

  const deleteZone = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      zones: prev.zones.filter((z) => z.id !== id),
    }));
  }, []);

  const addSession = useCallback((session: AnalysisSession) => {
    setDb((prev) => ({
      ...prev,
      sessions: [session, ...prev.sessions],
    }));
  }, []);

  const updateSession = useCallback((id: string, patch: Partial<AnalysisSession>) => {
    setDb((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  }, []);

  const addRiskEvents = useCallback(
    (events: RiskEvent[]) => {
      if (events.length === 0) return;
      setDb((prev) => {
        const existingEventIds = new Set(
          prev.incidents.map((i) => i.riskEventId).filter(Boolean)
        );
        const newIncidents: IncidentRecord[] = [];
        for (const ev of events) {
          if (ev.riskLevel === 'HIGH' && !existingEventIds.has(ev.id)) {
            existingEventIds.add(ev.id);
            const loc = prev.locations.find((l) => l.id === ev.locationId);
            newIncidents.push({
              id: generateId('INC'),
              createdAt: ev.timestamp,
              updatedAt: ev.timestamp,
              riskEventId: ev.id,
              category: ev.category,
              riskLevel: ev.riskLevel,
              riskScore: ev.riskScore,
              involvedRoadUsers: ev.involvedCategories,
              involvedTrackIds: ev.involvedTrackIds,
              detectionEvidence: ev.reason,
              videoTimestampSec: ev.frameTimeSec,
              frameThumbnailDataUrl: ev.frameThumbnailDataUrl,
              locationId: ev.locationId,
              locationName: ev.locationName || loc?.name || 'Location Unavailable',
              coordinates:
                loc && loc.latitude !== null && loc.longitude !== null
                  ? { lat: loc.latitude, lng: loc.longitude }
                  : null,
              recommendedAction: ev.recommendedIntervention,
              status: 'New' as IncidentStatus,
              source: ev.source,
              isHumanVerified: false,
              remarks: '',
            });
          }
        }
        return {
          ...prev,
          riskEvents: [...events, ...prev.riskEvents].slice(0, 500),
          incidents: [...newIncidents, ...prev.incidents].slice(0, 300),
        };
      });

      const highEv = events.find((e) => e.riskLevel === 'HIGH');
      if (highEv) {
        pushNotification({
          title: `High Visual Risk (${highEv.riskScore}/100)`,
          message: `${highEv.category} · ${highEv.involvedTrackIds.join(', ')}`,
          level: 'HIGH',
          module: 'near-miss',
        });
      }
    },
    [pushNotification]
  );

  const createIncidentFromRiskEvent = useCallback(
    (event: RiskEvent): IncidentRecord => {
      const existing = db.incidents.find((i) => i.riskEventId === event.id);
      if (existing) return existing;

      const loc = db.locations.find((l) => l.id === event.locationId);
      const record: IncidentRecord = {
        id: generateId('INC'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        riskEventId: event.id,
        category: event.category,
        riskLevel: event.riskLevel,
        riskScore: event.riskScore,
        involvedRoadUsers: event.involvedCategories,
        involvedTrackIds: event.involvedTrackIds,
        detectionEvidence: event.reason,
        videoTimestampSec: event.frameTimeSec,
        frameThumbnailDataUrl: event.frameThumbnailDataUrl,
        locationId: event.locationId,
        locationName: event.locationName || loc?.name || 'Location Unavailable',
        coordinates:
          loc && loc.latitude !== null && loc.longitude !== null
            ? { lat: loc.latitude, lng: loc.longitude }
            : null,
        recommendedAction: event.recommendedIntervention,
        status: 'New',
        source: event.source,
        isHumanVerified: false,
        remarks: '',
      };

      setDb((prev) => ({
        ...prev,
        incidents: [record, ...prev.incidents],
      }));
      return record;
    },
    [db.incidents, db.locations]
  );

  const updateIncident = useCallback((id: string, patch: Partial<IncidentRecord>) => {
    setDb((prev) => ({
      ...prev,
      incidents: prev.incidents.map((inc) =>
        inc.id === id
          ? {
              ...inc,
              ...patch,
              isHumanVerified:
                patch.status === 'Verified' || patch.status === 'Resolved'
                  ? true
                  : patch.status === 'New'
                  ? false
                  : patch.isHumanVerified ?? inc.isHumanVerified,
              updatedAt: new Date().toISOString(),
            }
          : inc
      ),
    }));
  }, []);

  const deleteIncident = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      incidents: prev.incidents.filter((inc) => inc.id !== id),
    }));
  }, []);

  const handleResetDemoData = useCallback(() => {
    setDb((prev) => resetDemoRecords(prev));
    pushNotification({
      title: 'Demonstration Data Reset',
      message: 'Simulated sessions, risk events, and sample incidents restored.',
      level: 'info',
      module: 'command-center',
    });
  }, [pushNotification]);

  const handleClearRealData = useCallback(() => {
    setDb((prev) => clearRealRecords(prev));
    pushNotification({
      title: 'Recorded Footage Data Cleared',
      message: 'All locally stored camera and video analysis records have been deleted.',
      level: 'info',
      module: 'settings',
    });
  }, [pushNotification]);

  return (
    <RakshaContext.Provider
      value={{
        hydrated,
        activeModule,
        setActiveModule,
        datasetFilter,
        setDatasetFilter,
        settings: db.settings,
        updateSettings,
        locations: db.locations,
        addLocation,
        deleteLocation,
        zones: db.zones,
        addZone,
        updateZone,
        deleteZone,
        sessions: db.sessions,
        addSession,
        updateSession,
        riskEvents: db.riskEvents,
        addRiskEvents,
        incidents: db.incidents,
        createIncidentFromRiskEvent,
        updateIncident,
        deleteIncident,
        handleResetDemoData,
        handleClearRealData,
        modelStatus: modelState.status,
        modelBackend: modelState.backendName,
        modelError: modelState.errorMessage,
        loadCvModel,
        isLiveCameraActive,
        setIsLiveCameraActive,
        notifications,
        pushNotification,
        markAllNotificationsRead,
        clearNotifications,
        selectedRiskEventId,
        setSelectedRiskEventId,
      }}
    >
      {children}
    </RakshaContext.Provider>
  );
};

export function useRaksha(): RakshaContextValue {
  const ctx = useContext(RakshaContext);
  if (!ctx) throw new Error('useRaksha must be used inside RakshaProvider');
  return ctx;
}
