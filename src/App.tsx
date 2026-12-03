import React, {useEffect, useRef, useState} from 'react';
import {
  CalendarClock,
  Camera,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MapPin,
  Plus,
  Sprout,
  Wallet,
} from 'lucide-react';
import {FinanceSection} from './components/FinanceSection';
import {GallerySection} from './components/GallerySection';
import {GardenMapSection} from './components/GardenMapSection';
import {HarvestSection} from './components/HarvestSection';
import {JournalSection} from './components/JournalSection';
import {OverviewSection} from './components/OverviewSection';
import {PlantPassportModal} from './components/PlantPassportModal';
import {SyncStatusBar} from './components/PWAInstallButton';
import {QuickLogDrawer} from './components/QuickLogDrawer';
import {ReportSection} from './components/ReportSection';
import {ScheduleSection} from './components/ScheduleSection';
import {useGardenStore} from './hooks/useGardenStore';
import type {PlantProfile} from './types/garden';

type NavTab =
  | 'overview'
  | 'journal'
  | 'schedule'
  | 'harvest'
  | 'finance'
  | 'gallery'
  | 'report'
  | 'map';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {id: 'overview', label: 'Ringkasan', shortLabel: 'Beranda', icon: LayoutDashboard},
  {id: 'journal', label: 'Jurnal', shortLabel: 'Jurnal', icon: ClipboardList},
  {id: 'schedule', label: 'Jadwal', shortLabel: 'Jadwal', icon: CalendarClock},
  {id: 'harvest', label: 'Panen', shortLabel: 'Panen', icon: Sprout},
  {id: 'finance', label: 'Kas', shortLabel: 'Kas', icon: Wallet},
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
    toggleJournalParaf,
    toggleReminder,
    completeRemindersByTypes,
    addHarvest,
    deleteHarvest,
    addFinance,
    deleteFinance,
    addPhoto,
    deletePhoto,
    togglePhotoVerified,
    addPlant,
    logWeeklyReport,
    deleteWeeklyReport,
    updateCycleReflection,
    updateNotificationSettings,
  } = useGardenStore();

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [passportPlant, setPassportPlant] = useState<PlantProfile | null>(null);
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({top: 0, behavior: 'smooth'});
    const btn = mobileTabRefs.current[tab];
    if (btn) {
      btn.scrollIntoView({behavior: 'smooth', inline: 'center', block: 'nearest'});
    }
  };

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
    <div className="min-h-screen flex flex-col bg-[#F4F7F4] text-slate-900 pb-20 md:pb-0">
      {/* Top Bar strictly following 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3 lg:gap-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleSelectTab('overview');
          }}
          className="flex items-center gap-2.5 shrink-0 min-w-0 group"
          aria-label="Beranda Kebun IRMA SMA Negeri 2 Ciamis"
        >
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/80 px-1.5 py-1 shrink-0">
            <img
              src="/assets/aistudio/images__1__848b234c.jpg"
              alt="Logo SMA Negeri 2 Ciamis"
              className="h-7 w-auto object-contain"
            />
            <span className="h-5 w-px bg-slate-200" aria-hidden="true" />
            <img
              src="/assets/aistudio/logo_irma_nurul_ihsan_72c5b009.png"
              alt="Logo IRMA Nurul Ihsan"
              className="h-7 w-auto object-contain"
            />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block font-display text-base sm:text-lg font-bold tracking-tight text-emerald-950 whitespace-nowrap">
              Kebun IRMA
            </span>
            <span className="hidden sm:block text-[10px] font-medium text-slate-500 whitespace-nowrap">
              SMAN 2 Ciamis
            </span>
          </span>
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-1 lg:gap-2.5 text-sm font-medium text-slate-600 overflow-x-auto no-scrollbar"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg transition-colors ${
                activeTab === item.id
                  ? 'bg-emerald-50 text-emerald-900 font-semibold'
                  : 'hover:text-slate-900 hover:bg-slate-100/80'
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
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
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8">
        {activeTab === 'overview' && (
          <OverviewSection
            state={state}
            isOnline={isOnline}
            pendingCount={pendingCount}
            onToggleReminder={toggleReminder}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onNavigateTab={handleSelectTab}
            onOpenPassport={(plant) => setPassportPlant(plant)}
            onAddPlant={addPlant}
          />
        )}

        {activeTab === 'journal' && (
          <JournalSection
            state={state}
            onOpenQuickLog={() => setQuickLogOpen(true)}
            onDeleteJournal={deleteJournal}
            onToggleJournalParaf={toggleJournalParaf}
            onOpenGallery={() => handleSelectTab('gallery')}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleSection
            state={state}
            onToggleReminder={toggleReminder}
            onUpdateNotifSettings={updateNotificationSettings}
          />
        )}

        {activeTab === 'harvest' && (
          <HarvestSection
            state={state}
            onAddHarvest={addHarvest}
            onDeleteHarvest={deleteHarvest}
            onOpenFinance={() => handleSelectTab('finance')}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceSection
            state={state}
            onAddFinance={addFinance}
            onDeleteFinance={deleteFinance}
          />
        )}

        {activeTab === 'gallery' && (
          <GallerySection
            state={state}
            onDeletePhoto={deletePhoto}
            onTogglePhotoVerified={togglePhotoVerified}
            onOpenQuickLog={() => setQuickLogOpen(true)}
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
      <footer className="border-t border-slate-200/80 bg-white px-4 sm:px-6 lg:px-8 py-5 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 leading-relaxed">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/80 px-2 py-1 shrink-0">
              <img
                src="/assets/aistudio/images__1__848b234c.jpg"
                alt="Logo SMA Negeri 2 Ciamis"
                className="h-6 w-auto object-contain"
              />
              <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
              <img
                src="/assets/aistudio/logo_irma_nurul_ihsan_72c5b009.png"
                alt="Logo IRMA Nurul Ihsan"
                className="h-6 w-auto object-contain"
              />
            </div>
            <div>
              Aksi Ekologi {state.metadata.clubName} · {state.metadata.schoolName} ({state.metadata.academicYear})
            </div>
          </div>
          <div>
            Pembina: {state.metadata.advisors.join(' · ')} · Koordinator: {state.metadata.coordinator}
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (smooth scrollable across 8 separated tabs) */}
      <nav
        aria-label="Navigasi utama ponsel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 flex items-center overflow-x-auto no-scrollbar h-16 px-1.5 gap-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                mobileTabRefs.current[item.id] = el;
              }}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`relative flex flex-col items-center justify-center h-12 min-w-[58px] flex-1 shrink-0 rounded-xl text-[10px] font-medium transition-colors px-1.5 ${
                active
                  ? 'bg-emerald-50 text-emerald-900 font-semibold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" aria-hidden="true" />
              <span className="truncate max-w-[54px]">{item.shortLabel}</span>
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
        onSavePhoto={addPhoto}
        onSaveHarvest={addHarvest}
        onCompleteReminders={completeRemindersByTypes}
      />

      <PlantPassportModal
        plant={passportPlant}
        journals={state.journals}
        onClose={handleClosePassport}
      />
    </div>
  );
}
