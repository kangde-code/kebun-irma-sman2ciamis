import React, {useEffect, useState} from 'react';
import {
  Camera,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MapPin,
  Plus,
  Sprout,
} from 'lucide-react';
import {GallerySection} from './components/GallerySection';
import {GardenMapSection} from './components/GardenMapSection';
import {HarvestFinanceSection} from './components/HarvestFinanceSection';
import {JournalScheduleSection} from './components/JournalScheduleSection';
import {OverviewSection} from './components/OverviewSection';
import {PlantPassportModal} from './components/PlantPassportModal';
import {SyncStatusBar} from './components/PWAInstallButton';
import {QuickLogDrawer} from './components/QuickLogDrawer';
import {ReportSection} from './components/ReportSection';
import {useGardenStore} from './hooks/useGardenStore';
import type {PlantProfile} from './types/garden';

type NavTab = 'overview' | 'journal' | 'harvest' | 'gallery' | 'report' | 'map';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {id: 'overview', label: 'Ringkasan', shortLabel: 'Beranda', icon: LayoutDashboard},
  {id: 'journal', label: 'Jurnal & Jadwal', shortLabel: 'Jurnal', icon: ClipboardList},
  {id: 'harvest', label: 'Panen & Kas', shortLabel: 'Panen', icon: Sprout},
  {id: 'gallery', label: 'Galeri', shortLabel: 'Galeri', icon: Camera},
  {id: 'report', label: 'Laporan', shortLabel: 'Laporan', icon: FileText},
  {id: 'map', label: 'Peta Lahan', shortLabel: 'Peta', icon: MapPin},
];

export default function App() {
  const {
    state,
    isCloudConnected,
    isOnline,
    pendingCount,
    isSyncing,
    lastSyncMessage,
    syncNow,
    addJournal,
    deleteJournal,
    toggleReminder,
    addHarvest,
    deleteHarvest,
    addFinance,
    deleteFinance,
    addPhoto,
    deletePhoto,
    addPlant,
    logWeeklyReport,
    deleteWeeklyReport,
    updateCycleReflection,
    updateNotificationSettings,
  } = useGardenStore();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [passportPlant, setPassportPlant] = useState<PlantProfile | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashSlug = window.location.hash.startsWith('#tanaman=')
      ? decodeURIComponent(window.location.hash.slice('#tanaman='.length))
      : null;
    const slug = params.get('tanaman') || hashSlug;
    if (slug) {
      const matched = state.plants.find((p) => p.slug === slug);
      if (matched) {
        setPassportPlant(matched);
      }
    }
  }, [state.plants]);

  const handleClosePassport = () => {
    setPassportPlant(null);
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('tanaman')) {
      url.searchParams.delete('tanaman');
      changed = true;
    }
    if (url.hash.startsWith('#tanaman=')) {
      url.hash = '';
      changed = true;
    }
    if (changed) {
      window.history.replaceState({}, '', url.toString());
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF8] text-slate-900 pb-20 md:pb-0">
      {/* Top Bar strictly following 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('overview');
          }}
          className="font-display text-lg font-bold tracking-tight text-emerald-950 whitespace-nowrap shrink-0"
        >
          Kebun IRMA
        </a>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                activeTab === item.id
                  ? 'text-emerald-800 font-semibold underline decoration-emerald-700 decoration-2 underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setQuickLogOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Catat Jurnal
          </button>
        </div>
      </header>

      {/* Workspace Automatic Sync & PWA Install Toolbar */}
      <SyncStatusBar
        isOnline={isOnline}
        pendingCount={pendingCount}
        isSyncing={isSyncing}
        lastSyncMessage={lastSyncMessage}
        onSyncNow={syncNow}
        isCloudConnected={isCloudConnected}
      />

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeTab === 'overview' && (
          <OverviewSection
            state={state}
            isOnline={isOnline}
            pendingCount={pendingCount}
            onToggleReminder={toggleReminder}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenPassport={(plant) => setPassportPlant(plant)}
            onAddPlant={addPlant}
          />
        )}

        {activeTab === 'journal' && (
          <JournalScheduleSection
            state={state}
            onToggleReminder={toggleReminder}
            onUpdateNotifSettings={updateNotificationSettings}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onDeleteJournal={deleteJournal}
          />
        )}

        {activeTab === 'harvest' && (
          <HarvestFinanceSection
            state={state}
            onAddHarvest={addHarvest}
            onDeleteHarvest={deleteHarvest}
            onAddFinance={addFinance}
            onDeleteFinance={deleteFinance}
          />
        )}

        {activeTab === 'gallery' && (
          <GallerySection
            state={state}
            onAddPhoto={addPhoto}
            onDeletePhoto={deletePhoto}
          />
        )}

        {activeTab === 'report' && (
          <ReportSection
            state={state}
            onLogWeeklyReport={logWeeklyReport}
            onDeleteWeeklyReport={deleteWeeklyReport}
            onUpdateReflection={updateCycleReflection}
          />
        )}

        {activeTab === 'map' && (
          <GardenMapSection state={state} isOnline={isOnline} />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            Aksi Ekologi {state.metadata.clubName} · {state.metadata.schoolName} ({state.metadata.academicYear})
          </div>
          <div>
            Pembina: {state.metadata.advisors.join(' · ')} · Koordinator: {state.metadata.coordinator}
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Navigasi utama ponsel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-6 items-center h-16"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center h-full min-h-[44px] text-[10px] font-medium transition-colors ${
                active ? 'text-emerald-800 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span className="truncate max-w-[56px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Drawers & Modals */}
      <QuickLogDrawer
        open={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        state={state}
        onSaveJournal={addJournal}
      />

      <PlantPassportModal
        plant={passportPlant}
        journals={state.journals}
        onClose={handleClosePassport}
      />
    </div>
  );
}
