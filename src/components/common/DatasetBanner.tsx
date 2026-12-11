import React from 'react';
import { RotateCcw } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';
import { DatasetFilterMode } from '@/src/types';

export const DatasetBanner: React.FC = () => {
  const { datasetFilter, setDatasetFilter, settings, handleResetDemoData } = useRaksha();

  const showDemoLabel =
    datasetFilter === 'demo_only' ||
    (datasetFilter === 'all' && settings.demoModeEnabled);

  const modes: Array<{ id: DatasetFilterMode; label: string }> = [
    { id: 'all', label: 'All Records' },
    { id: 'real_only', label: 'Real Captures' },
    { id: 'demo_only', label: 'Demo Data' },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80 dark:border-white/[0.07] text-xs no-print">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`font-medium ${
            showDemoLabel
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-teal-600 dark:text-teal-400'
          }`}
        >
          {showDemoLabel
            ? 'DEMONSTRATION MODE – SIMULATED DATA'
            : 'Real Camera & Video Analysis Only'}
        </span>
        <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
          ·
        </span>
        <span className="text-zinc-500 dark:text-zinc-400">
          {datasetFilter === 'all'
            ? 'Showing real captures alongside labelled demo samples'
            : datasetFilter === 'real_only'
            ? 'Showing only local camera & video detections'
            : 'Showing deterministic simulated safety samples'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-lg bg-zinc-200/60 dark:bg-white/[0.05] p-0.5">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setDatasetFilter(m.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                datasetFilter === m.id
                  ? 'bg-white dark:bg-[#1E2028] text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {showDemoLabel && (
          <button
            type="button"
            onClick={handleResetDemoData}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </button>
        )}
      </div>
    </div>
  );
};
