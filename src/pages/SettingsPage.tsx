import React from 'react';
import { ArrowRight, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { RoadUserCategory } from '@/src/types';
import { CATEGORY_META } from '@/src/utils/formatters';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    zones,
    handleResetDemoData,
    handleClearRealData,
    setActiveModule,
  } = useRaksha();

  const categories: RoadUserCategory[] = [
    'person',
    'motorcycle',
    'bicycle',
    'car',
    'bus',
    'truck',
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Detection, Visualization &amp; Risk Parameters
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Preferences persist locally in your browser across sessions.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Confidence Threshold
              </span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
                {Math.round(settings.confidenceThreshold * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={0.85}
              step={0.05}
              value={settings.confidenceThreshold}
              onChange={(e) =>
                updateSettings({ confidenceThreshold: Number(e.target.value) })
              }
              className="w-full accent-teal-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                Frame Sampling Interval
              </span>
              <span className="font-mono text-zinc-900 dark:text-zinc-100">
                {settings.frameIntervalMs} ms
              </span>
            </div>
            <input
              type="range"
              min={100}
              max={1000}
              step={50}
              value={settings.frameIntervalMs}
              onChange={(e) =>
                updateSettings({ frameIntervalMs: Number(e.target.value) })
              }
              className="w-full accent-teal-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Near-Miss Sensitivity
            </label>
            <select
              value={settings.riskSensitivity}
              onChange={(e) =>
                updateSettings({
                  riskSensitivity: e.target.value as 'low' | 'balanced' | 'high',
                })
              }
              className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            >
              <option value="low">Low (Conservative alerts)</option>
              <option value="balanced">Balanced (Recommended)</option>
              <option value="high">High (Sensitive VRU protection)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Local Retention Window
            </label>
            <select
              value={settings.dataRetentionDays}
              onChange={(e) =>
                updateSettings({ dataRetentionDays: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100"
            >
              <option value={7}>7 Days</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
              <option value={365}>365 Days</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 pt-2">
          <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Active Detection Categories
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {categories.map((cat) => (
              <label
                key={cat}
                className="flex items-center gap-2.5 rounded-lg border border-zinc-200/80 dark:border-white/[0.07] px-3 py-2 text-xs cursor-pointer hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
              >
                <input
                  type="checkbox"
                  checked={settings.enabledCategories[cat]}
                  onChange={(e) =>
                    updateSettings({
                      enabledCategories: {
                        ...settings.enabledCategories,
                        [cat]: e.target.checked,
                      },
                    })
                  }
                  className="accent-teal-500"
                />
                <span className="text-zinc-800 dark:text-zinc-200">
                  {CATEGORY_META[cat].label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-200/70 dark:divide-white/[0.07]">
        <div className="p-6 space-y-4">
          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Vision Overlay &amp; Privacy Toggles
          </h3>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                Privacy Masking Shields
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Masks pedestrian head and vehicle plate regions on overlays &amp; snapshots
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.privacyBlurEnabled}
              onChange={(e) => updateSettings({ privacyBlurEnabled: e.target.checked })}
              className="accent-teal-500"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                1.0s Predicted Trajectory Vectors
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Renders forward velocity arrows showing short-horizon movement
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showPredictedVectors}
              onChange={(e) => updateSettings({ showPredictedVectors: e.target.checked })}
              className="accent-teal-500"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                Spatial Conflict Heatmap
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Accumulates frame hotspots where conflicts repeatedly occur
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.showHeatmap}
              onChange={(e) => updateSettings({ showHeatmap: e.target.checked })}
              className="accent-teal-500"
            />
          </label>

          <div className="pt-2 border-t border-zinc-200/70 dark:border-white/[0.06] flex items-center justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">
              Configured Crossing Zones: {zones.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveModule('pedestrian-safety')}
              className="inline-flex items-center gap-1 font-medium text-teal-600 dark:text-teal-400 hover:underline"
            >
              Manage Zones
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Appearance, Exports &amp; Data
          </h3>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-600 dark:text-zinc-300">Theme</span>
            <div className="inline-flex rounded-lg bg-zinc-100 dark:bg-white/[0.05] p-0.5">
              {(['dark', 'light'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateSettings({ theme: t })}
                  className={`px-3 py-1 rounded-md capitalize ${
                    settings.theme === t
                      ? 'bg-white dark:bg-[#23262F] text-zinc-900 dark:text-zinc-100 font-medium shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-600 dark:text-zinc-300">Default Export Format</span>
            <select
              value={settings.defaultExportFormat}
              onChange={(e) =>
                updateSettings({ defaultExportFormat: e.target.value as 'csv' | 'json' })
              }
              className="rounded-lg border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] px-2.5 py-1 text-xs"
            >
              <option value="csv">CSV Spreadsheet</option>
              <option value="json">JSON Structured</option>
            </select>
          </div>

          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="text-zinc-600 dark:text-zinc-300">
              Show Demo Data in Combined View
            </span>
            <input
              type="checkbox"
              checked={settings.demoModeEnabled}
              onChange={(e) => updateSettings({ demoModeEnabled: e.target.checked })}
              className="accent-teal-500"
            />
          </label>

          <div className="pt-3 flex flex-wrap gap-2 border-t border-zinc-200/70 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={handleResetDemoData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/[0.05]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
            <button
              type="button"
              onClick={handleClearRealData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Real Records
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-5 space-y-2 text-xs">
        <div className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          <ShieldCheck className="h-4 w-4 text-teal-500" />
          Privacy &amp; Data Governance
        </div>
        <ul className="list-disc pl-5 space-y-1 text-zinc-600 dark:text-zinc-300 leading-relaxed">
          <li>Camera feeds start strictly on user request and stop immediately when monitoring ends.</li>
          <li>Detection and tracking run locally in your browser without uploading video streams.</li>
          <li>No facial recognition, license-plate OCR, or personal biometric storage is performed.</li>
        </ul>
      </div>
    </div>
  );
};
