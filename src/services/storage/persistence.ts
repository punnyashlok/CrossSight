import {
  AnalysisSession,
  AppSettings,
  IncidentRecord,
  MonitoredLocation,
  PolygonZone,
  RiskEvent,
} from '@/src/types';
import {
  createDemoSeedData,
  DEFAULT_LOCATIONS,
  DEFAULT_SETTINGS,
  DEFAULT_ZONES,
} from '@/src/services/demo/demoSeedData';

export interface PersistedDatabase {
  settings: AppSettings;
  locations: MonitoredLocation[];
  zones: PolygonZone[];
  sessions: AnalysisSession[];
  riskEvents: RiskEvent[];
  incidents: IncidentRecord[];
}

const DB_NAME = 'raksha_vision_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'primary_state';
const LS_FALLBACK_KEY = 'raksha_vision_fallback_state_v1';

function openIndexedDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function buildInitialState(): PersistedDatabase {
  const demo = createDemoSeedData();
  return {
    settings: { ...DEFAULT_SETTINGS },
    locations: [...DEFAULT_LOCATIONS],
    zones: [...DEFAULT_ZONES],
    sessions: demo.sessions,
    riskEvents: demo.riskEvents,
    incidents: demo.incidents,
  };
}

function applyRetentionPolicy(state: PersistedDatabase): PersistedDatabase {
  const days = Math.max(1, state.settings.dataRetentionDays || 30);
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

  const keepByDate = (iso: string) => {
    const t = Date.parse(iso);
    return Number.isNaN(t) || t >= cutoff;
  };

  return {
    ...state,
    sessions: state.sessions.filter((s) => s.source === 'simulated_demo' || keepByDate(s.startedAt)),
    riskEvents: state.riskEvents.filter((r) => r.source === 'simulated_demo' || keepByDate(r.timestamp)),
    incidents: state.incidents.filter((i) => i.source === 'simulated_demo' || keepByDate(i.createdAt)),
  };
}

export async function loadPersistedState(): Promise<PersistedDatabase> {
  const db = await openIndexedDB();
  if (db) {
    const loaded = await new Promise<PersistedDatabase | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(STATE_KEY);
        req.onsuccess = () => resolve((req.result as PersistedDatabase) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    if (loaded && loaded.settings) {
      return applyRetentionPolicy({
        ...buildInitialState(),
        ...loaded,
        settings: { ...DEFAULT_SETTINGS, ...loaded.settings },
      });
    }
  }

  // Fallback to localStorage
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedDatabase;
      if (parsed && parsed.settings) {
        return applyRetentionPolicy({
          ...buildInitialState(),
          ...parsed,
          settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
        });
      }
    }
  } catch {
    // Ignore parse error and fall back to defaults
  }

  return buildInitialState();
}

export async function savePersistedState(state: PersistedDatabase): Promise<void> {
  const clean = applyRetentionPolicy(state);
  const db = await openIndexedDB();
  if (db) {
    const saved = await new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(clean, STATE_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
    db.close();
    if (saved) return;
  }

  try {
    // Strip large thumbnails if localStorage quota is tight
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(clean));
  } catch {
    try {
      const compact: PersistedDatabase = {
        ...clean,
        riskEvents: clean.riskEvents.map((e) => ({ ...e, frameThumbnailDataUrl: undefined })),
        incidents: clean.incidents.map((i) => ({ ...i, frameThumbnailDataUrl: undefined })),
      };
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(compact));
    } catch {
      // Ignore quota overflow silently
    }
  }
}

export function resetDemoRecords(state: PersistedDatabase): PersistedDatabase {
  const freshDemo = createDemoSeedData();
  const realSessions = state.sessions.filter((s) => s.source !== 'simulated_demo');
  const realEvents = state.riskEvents.filter((r) => r.source !== 'simulated_demo');
  const realIncidents = state.incidents.filter((i) => i.source !== 'simulated_demo');

  return {
    ...state,
    sessions: [...freshDemo.sessions, ...realSessions],
    riskEvents: [...freshDemo.riskEvents, ...realEvents],
    incidents: [...freshDemo.incidents, ...realIncidents],
  };
}

export function clearRealRecords(state: PersistedDatabase): PersistedDatabase {
  return {
    ...state,
    sessions: state.sessions.filter((s) => s.source === 'simulated_demo'),
    riskEvents: state.riskEvents.filter((r) => r.source === 'simulated_demo'),
    incidents: state.incidents.filter((i) => i.source === 'simulated_demo'),
  };
}
