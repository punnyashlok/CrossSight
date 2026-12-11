import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { filterByDatasetMode } from '@/src/services/analytics/metrics';
import { MonitoredLocation, RiskLevel } from '@/src/types';
import { formatDateTime, RISK_LEVEL_META } from '@/src/utils/formatters';
import { DatasetBanner } from '@/src/components/common/DatasetBanner';

export const RiskMapPage: React.FC = () => {
  const { locations, addLocation, deleteLocation, incidents, datasetFilter } = useRaksha();

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [severityFilter, setSeverityFilter] = useState<'ALL' | RiskLevel>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<MonitoredLocation | null>(
    locations[0] ?? null
  );
  const [tileError, setTileError] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newRoadType, setNewRoadType] = useState('Urban Intersection');
  const [newLat, setNewLat] = useState('');
  const [newLng, setNewLng] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredIncidents = useMemo(() => {
    return filterByDatasetMode(incidents, datasetFilter).filter((inc) => {
      if (severityFilter !== 'ALL' && inc.riskLevel !== severityFilter) return false;
      if (dateFilter) {
        const incDate = inc.createdAt.slice(0, 10);
        if (incDate !== dateFilter) return false;
      }
      return true;
    });
  }, [incidents, datasetFilter, severityFilter, dateFilter]);

  const locationStats = useMemo(() => {
    const map = new Map<string, { total: number; high: number; medium: number; low: number }>();
    for (const inc of filteredIncidents) {
      const key = inc.locationId || 'LOC-UNMAPPED';
      const cur = map.get(key) ?? { total: 0, high: 0, medium: 0, low: 0 };
      cur.total += 1;
      if (inc.riskLevel === 'HIGH') cur.high += 1;
      else if (inc.riskLevel === 'MEDIUM') cur.medium += 1;
      else cur.low += 1;
      map.set(key, cur);
    }
    return map;
  }, [filteredIncidents]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [20.5937, 78.9629],
      zoom: 5,
      zoomControl: true,
    });

    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    });
    tiles.on('tileerror', () => {
      setTileError(true);
    });
    tiles.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const loc of locations) {
      if (loc.latitude === null || loc.longitude === null) continue;
      const stats = locationStats.get(loc.id) ?? { total: 0, high: 0, medium: 0, low: 0 };
      const color = stats.high > 0 ? '#EF4444' : stats.medium > 0 ? '#F59E0B' : '#14B8A6';

      const marker = L.circleMarker([loc.latitude, loc.longitude], {
        radius: Math.min(18, 8 + stats.total * 2),
        color,
        fillColor: color,
        fillOpacity: 0.45,
        weight: 2,
      });

      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4">
          <strong>${loc.name}</strong><br/>
          ${loc.city} · ${loc.roadType}<br/>
          High: ${stats.high} | Medium: ${stats.medium} | Total: ${stats.total}
        </div>`
      );
      marker.on('click', () => {
        setSelectedLocation(loc);
      });
      marker.addTo(group);
    }
  }, [locations, locationStats]);

  const handleAddLocation = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!newName.trim()) {
      setFormError('Location name is required.');
      return;
    }

    let lat: number | null = null;
    let lng: number | null = null;
    if (newLat.trim() || newLng.trim()) {
      const parsedLat = Number(newLat);
      const parsedLng = Number(newLng);
      if (
        !Number.isFinite(parsedLat) ||
        !Number.isFinite(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        setFormError(
          'Enter valid GPS latitude (-90..90) and longitude (-180..180), or leave both blank.'
        );
        return;
      }
      lat = parsedLat;
      lng = parsedLng;
    }

    const created = addLocation({
      name: newName.trim(),
      city: newCity.trim() || 'Unspecified',
      roadType: newRoadType,
      latitude: lat,
      longitude: lng,
      notes: newNotes.trim(),
      isDemo: false,
    });
    setSelectedLocation(created);
    setNewName('');
    setNewCity('');
    setNewLat('');
    setNewLng('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const selectedIncidents = useMemo(() => {
    if (!selectedLocation) return [];
    return filteredIncidents.filter(
      (i) =>
        i.locationId === selectedLocation.id ||
        (!i.locationId && selectedLocation.id === 'LOC-UNMAPPED')
    );
  }, [selectedLocation, filteredIncidents]);

  const unmappedIncidents = useMemo(
    () => filteredIncidents.filter((i) => !i.coordinates),
    [filteredIncidents]
  );

  return (
    <div className="space-y-5">
      <DatasetBanner />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-200/60 dark:bg-white/[0.05]">
            {(['ALL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSeverityFilter(lvl)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  severityFilter === lvl
                    ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {lvl === 'ALL' ? 'All' : lvl}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-white dark:bg-[#14161B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-xs text-teal-600 dark:text-teal-400 hover:underline"
            >
              Clear date
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-900 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Location
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddLocation}
          className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5 space-y-3"
        >
          <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Register Monitored Road Stretch
          </div>
          {formError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="Stretch / Junction Name *"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <input
              type="text"
              placeholder="City"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <select
              value={newRoadType}
              onChange={(e) => setNewRoadType(e.target.value)}
              className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            >
              <option>Urban Intersection</option>
              <option>School Zone</option>
              <option>Pedestrian Crossing</option>
              <option>Busy Market Road</option>
              <option>Highway Service Road</option>
            </select>
            <input
              type="text"
              placeholder="Latitude (optional)"
              value={newLat}
              onChange={(e) => setNewLat(e.target.value)}
              className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
            />
            <input
              type="text"
              placeholder="Longitude (optional)"
              value={newLng}
              onChange={(e) => setNewLng(e.target.value)}
              className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs font-mono text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              placeholder="Notes (sightline, bus bay, signal timing...)"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              className="flex-1 min-w-[240px] rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg border border-zinc-200 dark:border-white/[0.12] px-3.5 py-2 text-xs text-zinc-600 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-900"
              >
                Save Location
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Map + Location Inspector */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/70 dark:divide-white/[0.07] overflow-hidden">
        <div className="lg:col-span-2">
          {tileError && (
            <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
              Map tiles could not load offline. Use the monitored locations directory on the right.
            </div>
          )}
          <div ref={mapContainerRef} className="h-[460px] w-full z-0" />
        </div>

        <div className="p-5 space-y-4">
          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Monitored Locations ({locations.length})
          </h3>
          <div className="max-h-56 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
            {locations.map((loc) => {
              const st = locationStats.get(loc.id) ?? { total: 0, high: 0, medium: 0, low: 0 };
              const active = selectedLocation?.id === loc.id;
              return (
                <div
                  key={loc.id}
                  onClick={() => {
                    setSelectedLocation(loc);
                    if (loc.latitude !== null && loc.longitude !== null && mapInstanceRef.current) {
                      mapInstanceRef.current.setView([loc.latitude, loc.longitude], 13);
                    }
                  }}
                  className={`py-2.5 px-2 rounded-lg cursor-pointer flex items-center justify-between gap-2 ${
                    active ? 'bg-zinc-100 dark:bg-white/[0.07]' : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                      <MapPin className="h-3.5 w-3.5 text-teal-500 shrink-0" />
                      <span className="truncate">{loc.name}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
                      {loc.latitude !== null && loc.longitude !== null
                        ? `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`
                        : 'Coordinates Unavailable'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                      {st.total}
                    </span>
                    {loc.id !== 'LOC-UNMAPPED' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteLocation(loc.id);
                        }}
                        aria-label={`Remove ${loc.name}`}
                        className="p-1 text-zinc-400 hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {selectedLocation && (
            <div className="pt-3 border-t border-zinc-200/70 dark:border-white/[0.07] space-y-2 text-xs">
              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                {selectedLocation.name}
              </div>
              <div className="text-zinc-500 dark:text-zinc-400">
                {selectedLocation.city} · {selectedLocation.roadType}
              </div>
              {selectedLocation.notes && (
                <p className="text-zinc-600 dark:text-zinc-300">{selectedLocation.notes}</p>
              )}
              <div className="pt-1 font-medium text-zinc-800 dark:text-zinc-200">
                Incidents ({selectedIncidents.length})
              </div>
              <div className="max-h-36 overflow-y-auto divide-y divide-zinc-200/70 dark:divide-white/[0.06]">
                {selectedIncidents.length === 0 ? (
                  <div className="py-2 text-zinc-500 dark:text-zinc-400">
                    No matching incidents at this corridor.
                  </div>
                ) : (
                  selectedIncidents.map((inc) => (
                    <div key={inc.id} className="py-2">
                      <div className="flex justify-between font-mono">
                        <span className={RISK_LEVEL_META[inc.riskLevel].textClass}>
                          {inc.riskLevel} · {inc.riskScore}
                        </span>
                        <span className="text-zinc-500">{formatDateTime(inc.createdAt)}</span>
                      </div>
                      <div className="mt-0.5 text-zinc-700 dark:text-zinc-300 truncate">
                        {inc.category}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {unmappedIncidents.length > 0 && (
        <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5 space-y-2">
          <div className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Incidents Without GPS Coordinates ({unmappedIncidents.length})
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Coordinates are never invented. Incidents without GPS metadata appear here rather than on the map.
          </p>
          <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] text-xs">
            {unmappedIncidents.map((inc) => (
              <div key={inc.id} className="py-2 flex items-center justify-between">
                <span>
                  <span className="font-mono text-teal-600 dark:text-teal-400">{inc.id}</span> ·{' '}
                  {inc.category}
                </span>
                <span className="font-mono text-zinc-500">Coordinates Unavailable</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
