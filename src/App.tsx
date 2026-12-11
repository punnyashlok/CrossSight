import React, { useState } from 'react';
import { MotionConfig, motion, AnimatePresence } from 'motion/react';
import { RakshaProvider, useRaksha } from '@/src/context/RakshaContext';
import { Sidebar } from '@/src/components/layout/Sidebar';
import { TopHeader } from '@/src/components/layout/TopHeader';
import { CommandCenterPage } from '@/src/pages/CommandCenterPage';
import { LiveMonitoringPage } from '@/src/pages/LiveMonitoringPage';
import { VideoIntelligencePage } from '@/src/pages/VideoIntelligencePage';
import { NearMissPage } from '@/src/pages/NearMissPage';
import { PedestrianSafetyPage } from '@/src/pages/PedestrianSafetyPage';
import { RiskMapPage } from '@/src/pages/RiskMapPage';
import { IncidentsPage } from '@/src/pages/IncidentsPage';
import { AnalyticsPage } from '@/src/pages/AnalyticsPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { AboutPage } from '@/src/pages/AboutPage';

const ModuleViewport: React.FC = () => {
  const { activeModule, hydrated } = useRaksha();

  if (!hydrated) {
    return (
      <div className="p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6">
        <div className="h-8 w-64 rounded-lg bg-zinc-200 dark:bg-white/[0.06] animate-pulse" />
        <div className="h-36 rounded-xl bg-zinc-200/70 dark:bg-white/[0.04] animate-pulse" />
      </div>
    );
  }

  const renderPage = () => {
    switch (activeModule) {
      case 'command-center':
        return <CommandCenterPage />;
      case 'live-monitoring':
        return <LiveMonitoringPage />;
      case 'video-intelligence':
        return <VideoIntelligencePage />;
      case 'near-miss':
        return <NearMissPage />;
      case 'pedestrian-safety':
        return <PedestrianSafetyPage />;
      case 'risk-map':
        return <RiskMapPage />;
      case 'incidents':
        return <IncidentsPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutPage />;
    }
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activeModule}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        className="px-4 py-6 lg:px-8 lg:py-7 max-w-[1400px] mx-auto w-full"
      >
        {renderPage()}
      </motion.div>
    </AnimatePresence>
  );
};

export default function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <RakshaProvider>
        <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#0C0D10] text-zinc-900 dark:text-zinc-100">
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />
          <div className="flex-1 min-w-0 flex flex-col">
            <TopHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
            <main className="flex-1">
              <ModuleViewport />
            </main>
          </div>
        </div>
      </RakshaProvider>
    </MotionConfig>
  );
}
