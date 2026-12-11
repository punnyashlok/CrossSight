import React from 'react';
import { AlertCircle, CheckSquare, Shield } from 'lucide-react';
import { useRaksha } from '@/src/context/RakshaContext';

export const AboutPage: React.FC = () => {
  const { setActiveModule } = useRaksha();

  return (
    <div className="max-w-4xl space-y-6">
      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-6 space-y-3">
        <div className="text-xs font-medium text-teal-600 dark:text-teal-400">
          Road Safety Innovation Challenge &amp; Hackathon 2027 · India
        </div>
        <h2 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
          CrossSight — Proactive Road Safety Intelligence
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
          Indian urban intersections, school zones, market corridors, and highway service roads face acute safety risks involving two-wheeler riders, pedestrians, and cyclists. Rather than reviewing CCTV after a crash occurs, CrossSight analyses footage locally in the browser to track trajectories, monitor pedestrian crossings, and highlight near-miss indicators early.
        </p>
      </div>

      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-zinc-200/70 dark:divide-white/[0.07]">
        <div className="p-6 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <Shield className="h-4 w-4 text-teal-500" />
            Protected Road Users &amp; Scope
          </div>
          <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-300">
            <li>Motorcycle and scooter riders (two-wheelers)</li>
            <li>Pedestrians at zebra crossings and school zones</li>
            <li>Cyclists along shared urban curbs</li>
            <li>Intersections, market corridors, and service roads</li>
          </ul>
        </div>

        <div className="p-6 space-y-2.5 text-xs">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            Honest Technical Limitations
          </div>
          <ul className="list-disc pl-4 space-y-1 text-zinc-600 dark:text-zinc-300">
            <li>Uncalibrated monocular 2D cameras cannot measure calibrated physical meters or km/h speeds.</li>
            <li>Risk scores (0–100) are visual proximity and trajectory indicators, not confirmed collision probabilities.</li>
            <li>COCO-SSD is a general dataset model and may occasionally group auto-rickshaws under car or motorcycle classes.</li>
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14161B] p-6 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          <CheckSquare className="h-4 w-4 text-emerald-500" />
          2-Minute Live Demonstration Walkthrough
        </div>
        <ol className="list-decimal pl-5 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
          <li>Review corridor KPIs and risk trends in the Command Center.</li>
          <li>Open Crossing Zones to inspect or draw a custom zebra-crossing polygon.</li>
          <li>Open Video Lab and upload a road clip (or run Interactive Road Demo).</li>
          <li>Watch persistent track IDs, bounding boxes, and crossing-zone conflict highlights.</li>
          <li>Click Explain Score on any flagged event to inspect the 4-factor risk breakdown.</li>
          <li>Verify and export an incident report in Incidents, then view recommendations in Analytics.</li>
        </ol>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setActiveModule('video-intelligence')}
            className="rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-zinc-900"
          >
            Open Video Lab
          </button>
        </div>
      </div>
    </div>
  );
};
