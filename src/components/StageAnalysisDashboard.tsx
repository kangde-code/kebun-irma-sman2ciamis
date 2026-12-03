import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Droplets,
  Layers,
  PackageCheck,
  Shovel,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import type {GardenState, GrowthStage} from '../types/garden';

interface StageAnalysisDashboardProps {
  state: GardenState;
  onNavigateTab: (
    tab: 'journal' | 'schedule' | 'harvest' | 'finance' | 'gallery' | 'report' | 'map',
  ) => void;
}

const ORDERED_STAGES: {
  stage: GrowthStage;
  stepNumber: number;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {
    stage: 'Persiapan',
    stepNumber: 1,
    shortLabel: 'Persiapan',
    subtitle: 'Media tanam, bedengan, pH & pupuk dasar',
    icon: Shovel,
  },
  {
    stage: 'Semai',
    stepNumber: 2,
    shortLabel: 'Semai',
    subtitle: 'Penyemaian benih & cek daya kecambah',
    icon: Sprout,
  },
  {
    stage: 'Pindah tanam',
    stepNumber: 3,
    shortLabel: 'Pindah Tanam',
    subtitle: 'Pemindahan bibit ke bedengan utama',
    icon: ArrowRight,
  },
  {
    stage: 'Pemeliharaan',
    stepNumber: 4,
    shortLabel: 'Pemeliharaan',
    subtitle: 'Siram pagi/sore, gulma, pupuk & pengendalian hama',
    icon: Droplets,
  },
  {
    stage: 'Panen',
    stepNumber: 5,
    shortLabel: 'Panen',
    subtitle: 'Pemanenan, pembersihan & penimbangan hasil',
    icon: PackageCheck,
  },
  {
    stage: 'Pengolahan/Pemasaran',
    stepNumber: 6,
    shortLabel: 'Pemasaran',
    subtitle: 'Penjualan kas, pengolahan produk & berbagi',
    icon: TrendingUp,
  },
];

function computeDaysSince(dateStr: string): number {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  const diff = Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export const StageAnalysisDashboard: React.FC<StageAnalysisDashboardProps> = ({
  state,
  onNavigateTab,
}) => {
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');

  const plantCycleRows = useMemo(() => {
    return state.plants
      .filter((p) => selectedPlantId === 'ALL' || p.id === selectedPlantId)
      .map((plant) => {
        const plantJournals = [...state.journals]
          .filter((j) => j.plantId === plant.id)
          .sort((a, b) => a.date.localeCompare(b.date));
        const plantHarvests = state.harvests.filter((h) => h.plantId === plant.id);
        const latestJournal = plantJournals[plantJournals.length - 1];

        let effectiveStage: GrowthStage = latestJournal?.stage ?? plant.stage;
        if (plantHarvests.length > 0 && ORDERED_STAGES.findIndex((s) => s.stage === effectiveStage) < 4) {
          effectiveStage = plantHarvests.some((h) => h.utilization === 'Dijual' || h.utilization === 'Diolah')
            ? 'Pengolahan/Pemasaran'
            : 'Panen';
        }

        const stageIdx = Math.max(
          0,
          ORDERED_STAGES.findIndex((s) => s.stage === effectiveStage),
        );
        const hss = computeDaysSince(plant.plantedDate);
        const cycleTarget = Math.max(1, plant.harvestCycleDays || 35);
        const pct = Math.min(100, Math.max(5, Math.round((hss / cycleTarget) * 100)));
        const daysRemaining = Math.max(0, cycleTarget - hss);

        return {
          plant,
          effectiveStage,
          stageIdx,
          hss,
          cycleTarget,
          daysRemaining,
          pct,
          journalCount: plantJournals.length,
          harvestGrams: plantHarvests.reduce((sum, h) => sum + h.weightGrams, 0),
        };
      });
  }, [state.plants, state.journals, state.harvests, selectedPlantId]);

  const stageMetrics = useMemo(() => {
    const filteredJournals =
      selectedPlantId === 'ALL'
        ? state.journals
        : state.journals.filter((j) => j.plantId === selectedPlantId);
    const filteredHarvests =
      selectedPlantId === 'ALL'
        ? state.harvests
        : state.harvests.filter((h) => h.plantId === selectedPlantId);

    const highestPlantStageIdx =
      plantCycleRows.length > 0
        ? Math.max(...plantCycleRows.map((row) => row.stageIdx))
        : 0;

    let highestObservedIdx = highestPlantStageIdx;
    ORDERED_STAGES.forEach((item, idx) => {
      if (filteredJournals.some((j) => j.stage === item.stage)) {
        highestObservedIdx = Math.max(highestObservedIdx, idx);
      }
      if ((item.stage === 'Panen' || item.stage === 'Pengolahan/Pemasaran') && filteredHarvests.length > 0) {
        if (
          item.stage === 'Panen' ||
          filteredHarvests.some((h) => h.utilization === 'Dijual' || h.utilization === 'Diolah')
        ) {
          highestObservedIdx = Math.max(highestObservedIdx, idx);
        }
      }
    });

    return ORDERED_STAGES.map((item, idx) => {
      const stageJournals = filteredJournals.filter((j) => j.stage === item.stage);
      const stagePhotos =
        selectedPlantId === 'ALL'
          ? state.photos.filter((p) => p.stage === item.stage)
          : state.photos.filter(
              (p) =>
                p.stage === item.stage &&
                stageJournals.some((j) => j.photoId === p.id),
            );
      const parafedCount = stageJournals.filter((j) => Boolean(j.supervisorInitials)).length;

      let avgHeight: number | null = null;
      let avgLeaves: number | null = null;
      if (stageJournals.length > 0) {
        const sumHeight = stageJournals.reduce(
          (acc, j) => acc + (j.sample1Cm + j.sample2Cm + j.sample3Cm) / 3,
          0,
        );
        const sumLeaves = stageJournals.reduce((acc, j) => acc + j.leafCount, 0);
        avgHeight = sumHeight / stageJournals.length;
        avgLeaves = sumLeaves / stageJournals.length;
      }

      const totalHarvestGrams =
        item.stage === 'Panen'
          ? filteredHarvests.reduce((acc, h) => acc + h.weightGrams, 0)
          : item.stage === 'Pengolahan/Pemasaran'
            ? filteredHarvests
                .filter((h) => h.utilization === 'Dijual' || h.utilization === 'Diolah' || h.utilization === 'Dibagikan')
                .reduce((acc, h) => acc + h.weightGrams, 0)
            : 0;

      const hasData =
        stageJournals.length > 0 ||
        stagePhotos.length > 0 ||
        (item.stage === 'Panen' && filteredHarvests.length > 0) ||
        (item.stage === 'Pengolahan/Pemasaran' &&
          filteredHarvests.some((h) => h.utilization === 'Dijual' || h.utilization === 'Diolah'));

      const status: 'Selesai' | 'Aktif' | 'Belum Tercatat' =
        idx < highestObservedIdx
          ? 'Selesai'
          : idx === highestObservedIdx
            ? 'Aktif'
            : hasData
              ? 'Aktif'
              : 'Belum Tercatat';

      return {
        ...item,
        status,
        journalCount: stageJournals.length,
        photoCount: stagePhotos.length,
        parafedCount,
        avgHeight,
        avgLeaves,
        harvestCount: item.stage === 'Panen' ? filteredHarvests.length : 0,
        totalHarvestGrams,
        soldCount:
          item.stage === 'Pengolahan/Pemasaran'
            ? filteredHarvests.filter((h) => h.utilization === 'Dijual').length
            : 0,
        sharedCount:
          item.stage === 'Pengolahan/Pemasaran'
            ? filteredHarvests.filter((h) => h.utilization === 'Dibagikan').length
            : 0,
        processedCount:
          item.stage === 'Pengolahan/Pemasaran'
            ? filteredHarvests.filter((h) => h.utilization === 'Diolah').length
            : 0,
      };
    });
  }, [state.journals, state.photos, state.harvests, plantCycleRows, selectedPlantId]);

  const totalJournals = stageMetrics.reduce((a, m) => a + m.journalCount, 0);
  const totalParafed = stageMetrics.reduce((a, m) => a + m.parafedCount, 0);
  const activeStageCount = stageMetrics.filter((m) => m.status !== 'Belum Tercatat').length;
  const highestActiveIdx = Math.max(
    0,
    stageMetrics.reduce((last, item, i) => (item.status !== 'Belum Tercatat' ? i : last), 0),
  );
  const pipelineFillPct = Math.round((highestActiveIdx / Math.max(1, ORDERED_STAGES.length - 1)) * 100);
  const currentStageObj = stageMetrics[highestActiveIdx] ?? stageMetrics[0];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-700" aria-hidden="true" />
            Alur Proses Budidaya Hingga Panen
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Visualisasi perjalanan 6 tahap kebun dari persiapan media, perawatan harian, hingga panen &amp; pemasaran
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar max-w-full">
          <button
            type="button"
            onClick={() => setSelectedPlantId('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedPlantId === 'ALL'
                ? 'bg-emerald-800 text-white shadow-sm font-semibold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            Semua Tanaman
          </button>
          {state.plants.map((plant) => (
            <button
              key={plant.id}
              type="button"
              onClick={() => setSelectedPlantId(plant.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedPlantId === plant.id
                  ? 'bg-emerald-800 text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              {plant.name}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Stepper Timeline: Persiapan -> Panen -> Pemasaran */}
      <div className="rounded-2xl border border-emerald-200/80 bg-[#F7FAF7] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-emerald-950">
              Posisi Siklus Kebun Saat Ini: <span className="text-emerald-800">{currentStageObj?.stage}</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5 font-mono tabular-nums">
              {activeStageCount} dari {ORDERED_STAGES.length} tahap tercapai · {totalJournals} jurnal · {totalParafed} diparaf Pembina
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigateTab('journal')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Buka Jurnal <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('harvest')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline cursor-pointer"
            >
              Data Panen <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Desktop horizontal connected progress pipeline */}
        <div className="relative pt-1">
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-6 left-[8%] right-[8%] h-1 rounded-full bg-slate-200"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-700 to-emerald-500 transition-all duration-500"
              style={{width: `${pipelineFillPct}%`}}
            />
          </div>

          <div className="relative grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {stageMetrics.map((m) => {
              const Icon = m.icon;
              const isDone = m.status === 'Selesai';
              const isCurrent = m.status === 'Aktif';
              return (
                <div key={m.stage} className="flex flex-col items-center text-center gap-1.5">
                  <div
                    className={`relative z-10 flex h-11 w-11 items-center justify-center rounded-2xl border transition-all ${
                      isDone
                        ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                        : isCurrent
                          ? 'border-emerald-700 bg-white text-emerald-800 ring-4 ring-emerald-200/70 shadow-sm'
                          : 'border-slate-200 bg-white text-slate-400'
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div
                      className={`text-xs font-semibold leading-tight ${
                        isCurrent || isDone ? 'text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {m.stepNumber}. {m.shortLabel}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500">
                      {m.stage === 'Panen' && m.harvestCount > 0
                        ? `${(m.totalHarvestGrams / 1000).toFixed(1)} kg`
                        : `${m.journalCount} jurnal`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Per-Plant Age (HSS) & Countdown to Harvest */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {plantCycleRows.map((row) => {
          const isReadyOrHarvested = row.daysRemaining === 0 || row.harvestGrams > 0;
          return (
            <div
              key={row.plant.id}
              className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{row.plant.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {row.plant.plotName} · Tahap {row.effectiveStage}
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold tabular-nums text-emerald-800">
                  {row.pct}%
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isReadyOrHarvested
                        ? 'bg-gradient-to-r from-emerald-700 to-emerald-500'
                        : 'bg-emerald-700'
                    }`}
                    style={{width: `${row.pct}%`}}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600">
                  <span>Usia {row.hss} HSS</span>
                  <span>
                    {row.harvestGrams > 0
                      ? `Panen ${(row.harvestGrams / 1000).toFixed(2)} kg`
                      : row.daysRemaining === 0
                        ? 'Siap Panen'
                        : `±${row.daysRemaining} hari menuju panen`}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 6-Stage Detailed Breakdown Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {stageMetrics.map((m) => {
          const StageIcon = m.icon;
          const statusColor =
            m.status === 'Selesai'
              ? 'text-emerald-800'
              : m.status === 'Aktif'
                ? 'text-amber-800'
                : 'text-slate-500';

          return (
            <article
              key={m.stage}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                m.status === 'Aktif'
                  ? 'border-emerald-300 bg-emerald-50/25'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-slate-500">
                    Tahap {m.stepNumber}
                  </span>
                  <span className={`inline-flex items-center gap-1 font-semibold ${statusColor}`}>
                    {m.status === 'Selesai' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {m.status}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <StageIcon className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  {m.stage}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">{m.subtitle}</p>
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2 font-mono tabular-nums text-center">
                  <div className="rounded-lg bg-slate-50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500">Jurnal</div>
                    <div className="font-semibold text-slate-900">{m.journalCount}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500 flex items-center justify-center gap-0.5">
                      <Camera className="w-2.5 h-2.5" aria-hidden="true" />
                      Foto
                    </div>
                    <div className="font-semibold text-slate-900">{m.photoCount}</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-1.5 px-1">
                    <div className="text-[10px] text-slate-500 flex items-center justify-center gap-0.5">
                      <ClipboardCheck className="w-2.5 h-2.5" aria-hidden="true" />
                      Paraf
                    </div>
                    <div className="font-semibold text-emerald-800">
                      {m.parafedCount}/{m.journalCount}
                    </div>
                  </div>
                </div>

                {m.avgHeight !== null && m.avgLeaves !== null && (
                  <div className="text-[11px] text-slate-600 font-mono tabular-nums flex items-center justify-between">
                    <span>Rata2 tinggi: {m.avgHeight.toFixed(1)} cm</span>
                    <span>{Math.round(m.avgLeaves)} daun</span>
                  </div>
                )}

                {m.stage === 'Panen' && (
                  <div className="text-[11px] text-emerald-800 font-mono tabular-nums">
                    {m.harvestCount > 0
                      ? `${m.harvestCount} kali panen · ${(m.totalHarvestGrams / 1000).toFixed(2)} kg`
                      : 'Belum ada catatan panen'}
                  </div>
                )}

                {m.stage === 'Pengolahan/Pemasaran' && (
                  <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                    {m.soldCount + m.sharedCount + m.processedCount > 0
                      ? `Dijual: ${m.soldCount} · Dibagikan: ${m.sharedCount} · Diolah: ${m.processedCount}`
                      : 'Belum ada catatan penyaluran hasil'}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
