import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileWarning,
  Film,
  Info,
  LayoutDashboard,
  MapPin,
  Settings,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { NavModuleId } from '@/src/types';
import { useRaksha } from '@/src/context/RakshaContext';

export interface NavItem {
  id: NavModuleId;
  label: string;
  group: 'Monitor' | 'Safety Intelligence' | 'System';
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'command-center', label: 'Command Center', group: 'Monitor', icon: LayoutDashboard },
  { id: 'live-monitoring', label: 'Live Camera', group: 'Monitor', icon: Camera },
  { id: 'video-intelligence', label: 'Video Lab', group: 'Monitor', icon: Film },
  { id: 'near-miss', label: 'Near-Miss Risk', group: 'Safety Intelligence', icon: AlertTriangle },
  { id: 'pedestrian-safety', label: 'Crossing Zones', group: 'Safety Intelligence', icon: ShieldAlert },
  { id: 'risk-map', label: 'Risk Map', group: 'Safety Intelligence', icon: MapPin },
  { id: 'incidents', label: 'Incidents', group: 'Safety Intelligence', icon: FileWarning },
  { id: 'analytics', label: 'Analytics', group: 'Safety Intelligence', icon: BarChart3 },
  { id: 'settings', label: 'Settings', group: 'System', icon: Settings },
  { id: 'about', label: 'About & Guide', group: 'System', icon: Info },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { activeModule, setActiveModule, isLiveCameraActive, incidents } = useRaksha();
  const newIncidentCount = incidents.filter((i) => i.status === 'New').length;

  const handleSelect = (id: NavModuleId) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const groups: Array<NavItem['group']> = ['Monitor', 'Safety Intelligence', 'System'];

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#111318] border-r border-zinc-200/80 dark:border-white/[0.07] select-none">
      <div className="flex flex-col min-h-0">
        {/* Brand Header */}
        <div className="flex h-15 items-center justify-between px-4 border-b border-zinc-200/80 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900">
              <Shield className="h-4 w-4" />
            </div>
            {!collapsed && (
              <span className="font-display text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap truncate">
                CrossSight
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary modules">
          {groups.map((groupName) => (
            <div key={groupName} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
                  {groupName}
                </div>
              )}
              {NAV_ITEMS.filter((i) => i.group === groupName).map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={`group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-white/[0.1] dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active
                          ? 'text-teal-400 dark:text-teal-400'
                          : 'text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300'
                      }`}
                    />
                    {!collapsed && (
                      <span className="flex-1 text-left truncate">{item.label}</span>
                    )}
                    {!collapsed && item.id === 'live-monitoring' && isLiveCameraActive && (
                      <span className="font-mono text-[11px] font-semibold text-emerald-500">
                        Live
                      </span>
                    )}
                    {!collapsed && item.id === 'incidents' && newIncidentCount > 0 && (
                      <span className="font-mono text-[11px] tabular-nums text-amber-500">
                        {newIncidentCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {!collapsed && (
        <div className="px-4 py-3.5 border-t border-zinc-200/80 dark:border-white/[0.07] text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Private on-device vision analysis. No raw footage leaves your browser.
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
