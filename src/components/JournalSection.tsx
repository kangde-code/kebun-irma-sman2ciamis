import React, {useMemo, useState} from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  FileDown,
  LineChart,
  Lock,
  NotebookPen,
  Pencil,
  PenLine,
  Trash2,
} from 'lucide-react';
import {exportOfficialJournalPdf} from '../lib/exports';
import type {RolePermissions} from '../lib/rbac';
import type {DailyJournalEntry, GardenState} from '../types/garden';
import {GrowthCharts} from './GrowthCharts';
import {StyledSelect} from './ui/StyledSelect';

interface JournalSectionProps {
  state: GardenState;
  permissions: RolePermissions;
  onOpenQuickLog: () => void;
  onEditJournal: (entry: DailyJournalEntry) => void;
  onDeleteJournal: (id: string) => Promise<void>;
  onToggleJournalParaf: (id: string) => Promise<void>;
  onOpenGallery: () => void;
}

type JournalSubView = 'ALL' | 'JOURNAL' | 'GROWTH';

export const JournalSection: React.FC<JournalSectionProps> = ({
  state,
  permissions,
  onOpenQuickLog,
  onEditJournal,
  onDeleteJournal,
  onToggleJournalParaf,
  onOpenGallery,
}) => {
  const [subView, setSubView] = useState<JournalSubView>('ALL');
  const [filterJournalPlant, setFilterJournalPlant] = useState<string>('ALL');
  const [filterGrowthPlant, setFilterGrowthPlant] = useState<string>('ALL');
  const [confirmDeleteJournalId, setConfirmDeleteJournalId] = useState<string | null>(null);
  const [deletingJournalId, setDeletingJournalId] = useState<string | null>(null);
  const [togglingParafId, setTogglingParafId] = useState<string | null>(null);
  const [confirmDeleteGrowthId, setConfirmDeleteGrowthId] = useState<string | null>(null);
  const [deletingGrowthId, setDeletingGrowthId] = useState<string | null>(null);

  const handleToggleParaf = async (id: string) => {
    setTogglingParafId(id);
    try {
      await onToggleJournalParaf(id);
    } finally {
      setTogglingParafId(null);
    }
  };

  const handleConfirmDeleteJournal = async (id: string) => {
    setDeletingJournalId(id);
    try {
      await onDeleteJournal(id);
      setConfirmDeleteJournalId(null);
      if (confirmDeleteGrowthId === id) {
        setConfirmDeleteGrowthId(null);
      }
    } finally {
      setDeletingJournalId(null);
    }
  };

  const handleConfirmDeleteGrowth = async (id: string) => {
    setDeletingGrowthId(id);
    try {
      await onDeleteJournal(id);
      setConfirmDeleteGrowthId(null);
      if (confirmDeleteJournalId === id) {
        setConfirmDeleteJournalId(null);
      }
    } finally {
      setDeletingGrowthId(null);
    }
  };

  const plantMap = useMemo(
    () => new Map(state.plants.map((p) => [p.id, p.name])),
    [state.plants],
  );

  const photoMap = useMemo(
    () => new Map(state.photos.map((p) => [p.id, p])),
    [state.photos],
  );

  const visibleJournals = useMemo(() => {
    return [...state.journals]
      .filter((j) => filterJournalPlant === 'ALL' || j.plantId === filterJournalPlant)
      .sort((a, b) => b.date.localeCompare(a.date) || b.weekNumber - a.weekNumber);
  }, [state.journals, filterJournalPlant]);

  const growthRecapRows = useMemo(() => {
    const chronological = [...state.journals].sort(
      (a, b) => a.date.localeCompare(b.date) || a.weekNumber - b.weekNumber,
    );
    const prevAvgByPlant = new Map<string, number>();

    const enriched = chronological.map((j) => {
      const avg = (j.sample1Cm + j.sample2Cm + j.sample3Cm) / 3;
      const prevAvg = prevAvgByPlant.get(j.plantId);
      const deltaCm = prevAvg !== undefined ? avg - prevAvg : null;
      prevAvgByPlant.set(j.plantId, avg);
      return {
        ...j,
        avgCm: avg,
        deltaCm,
      };
    });

    return enriched
      .filter((j) => filterGrowthPlant === 'ALL' || j.plantId === filterGrowthPlant)
      .sort((a, b) => b.date.localeCompare(a.date) || b.weekNumber - a.weekNumber);
  }, [state.journals, filterGrowthPlant]);

  const plantGrowthSummaries = useMemo(() => {
    return state.plants
      .filter((p) => filterGrowthPlant === 'ALL' || p.id === filterGrowthPlant)
      .map((plant) => {
        const entries = [...state.journals]
          .filter((j) => j.plantId === plant.id)
          .sort((a, b) => a.date.localeCompare(b.date) || a.weekNumber - b.weekNumber);
        if (entries.length === 0) {
          return {
            plant,
            count: 0,
            latestAvg: null as number | null,
            latestLeaves: null as number | null,
            totalGain: null as number | null,
            latestWeek: null as number | null,
          };
        }
        const first = entries[0];
        const latest = entries[entries.length - 1];
        const firstAvg = (first.sample1Cm + first.sample2Cm + first.sample3Cm) / 3;
        const latestAvg = (latest.sample1Cm + latest.sample2Cm + latest.sample3Cm) / 3;
        return {
          plant,
          count: entries.length,
          latestAvg,
          latestLeaves: latest.leafCount,
          totalGain: entries.length > 1 ? latestAvg - firstAvg : 0,
          latestWeek: latest.weekNumber,
        };
      });
  }, [state.plants, state.journals, filterGrowthPlant]);

  const showJournal = subView === 'ALL' || subView === 'JOURNAL';
  const showGrowth = subView === 'ALL' || subView === 'GROWTH';

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Sub-navigation Switcher separating Jurnal Harian & Rekap Pertumbuhan */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            Jurnal Harian & Rekap Pertumbuhan Tanaman
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Catatan kegiatan piket harian, dokumentasi foto terhubung ke galeri, serta pengukuran pertumbuhan tanaman sampel
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter bagian jurnal dan pertumbuhan"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar max-w-full self-start md:self-auto"
        >
          {(
            [
              {id: 'ALL', label: 'Semua'},
              {id: 'JOURNAL', label: 'Jurnal Harian'},
              {id: 'GROWTH', label: 'Rekap Pertumbuhan'},
            ] as {id: JournalSubView; label: string}[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subView === tab.id}
              onClick={() => setSubView(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 min-h-[36px] ${
                subView === tab.id
                  ? 'bg-emerald-800 text-white shadow-sm font-semibold cursor-default'
                  : 'text-slate-600 cursor-pointer hover:text-emerald-950 hover:bg-white/80 active:cursor-grabbing active:bg-emerald-700 active:text-white active:scale-[0.96]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: Jurnal Harian Piket Kebun */}
      {showJournal && (
        <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                Jurnal Harian Piket Kebun
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan kegiatan perawatan harian, petugas piket, cuaca, tindakan lapangan, dan foto yang terhubung ke galeri
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StyledSelect
                compact
                wrapperClassName="min-w-[165px]"
                value={filterJournalPlant}
                onChange={(e) => setFilterJournalPlant(e.target.value)}
                aria-label="Filter jurnal harian berdasarkan tanaman"
              >
                <option value="ALL">Semua Tanaman</option>
                {state.plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </StyledSelect>
              {permissions.canExportReports && (
                <button
                  type="button"
                  onClick={() => exportOfficialJournalPdf(state)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                  Unduh PDF Jurnal Resmi
                </button>
              )}
              {permissions.canCreateJournal && (
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-emerald-900 hover:to-emerald-800 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer transition-all"
                >
                  <NotebookPen className="w-4 h-4" aria-hidden="true" />
                  Catat Jurnal Harian
                </button>
              )}
            </div>
          </div>

          {visibleJournals.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada catatan jurnal harian untuk tanaman yang dipilih.
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="mt-4 md:hidden divide-y divide-slate-100">
                {visibleJournals.map((j) => {
                  const acts = [
                    j.activities.siramPagi && 'Siram pagi',
                    j.activities.siramSore && 'Siram sore',
                    j.activities.gulma && 'Gulma',
                    j.activities.pupuk && 'Pupuk',
                    j.activities.hama && 'Hama',
                  ]
                    .filter(Boolean)
                    .join(', ');
                  const plantName = plantMap.get(j.plantId) ?? j.plantId;
                  const attachedPhoto = j.photoId ? photoMap.get(j.photoId) : undefined;
                  return (
                    <div key={j.id} className="py-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900">
                            {plantName} · {j.stage}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {j.date} · {j.dayName} · Minggu ke-{j.weekNumber}
                            {j.groupId ? ` · ${j.groupId}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {permissions.canEditOwnJournal &&
                            (!j.supervisorInitials ? (
                              <button
                                type="button"
                                onClick={() => onEditJournal(j)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 shrink-0 min-h-[36px]"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Edit Jurnal
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 shrink-0">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                Terkunci
                              </span>
                            ))}
                          {permissions.canDeleteJournalOrPhoto &&
                            (confirmDeleteJournalId === j.id ? (
                              <div className="inline-flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={deletingJournalId === j.id}
                                  onClick={() => void handleConfirmDeleteJournal(j.id)}
                                  className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                                >
                                  {deletingJournalId === j.id ? '...' : 'Yakin'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteJournalId(null)}
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteJournalId(j.id)}
                                aria-label={`Hapus jurnal harian ${plantName} tanggal ${j.date}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0 min-h-[36px]"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Hapus
                              </button>
                            ))}
                        </div>
                      </div>
                      <div className="text-xs text-slate-700">
                        <span className="font-medium text-slate-900">Petugas:</span>{' '}
                        {j.petugas.join(', ') || 'Tim Piket'} ({j.recorderName || 'Sekretaris IRMA'})
                      </div>
                      <div className="text-xs text-slate-600">
                        <span className="font-medium text-slate-800">{j.weather}</span> ·{' '}
                        {acts || 'Observasi rutin'} ·{' '}
                        {j.documented ? 'Terdokumentasi' : 'Tanpa foto'}
                      </div>
                      {j.issueAndAction && (
                        <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2">
                          {j.issueAndAction}
                        </p>
                      )}
                      {attachedPhoto && (
                        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                          <img
                            src={attachedPhoto.imageUrl}
                            alt={attachedPhoto.caption}
                            className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs text-slate-700 line-clamp-1">
                              {attachedPhoto.caption}
                            </div>
                            <button
                              type="button"
                              onClick={onOpenGallery}
                              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                            >
                              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                              Lihat di Galeri →
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="pt-1 flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-500">Pemeriksaan Pembina:</span>
                        {permissions.canParafJournal ? (
                          <button
                            type="button"
                            disabled={togglingParafId === j.id}
                            onClick={() => void handleToggleParaf(j.id)}
                            aria-label={
                              j.supervisorInitials
                                ? `Batalkan paraf Pembina untuk jurnal ${plantName} tanggal ${j.date}`
                                : `Beri paraf Pembina untuk jurnal ${plantName} tanggal ${j.date}`
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors min-h-[34px] disabled:opacity-50 ${
                              j.supervisorInitials
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            }`}
                          >
                            {j.supervisorInitials ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {togglingParafId === j.id
                                    ? 'Menyimpan...'
                                    : `Diperiksa (${j.supervisorInitials})`}
                                </span>
                              </>
                            ) : (
                              <>
                                <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>
                                  {togglingParafId === j.id ? 'Menyimpan...' : 'Beri Paraf Pembina'}
                                </span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium ${
                              j.supervisorInitials
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {j.supervisorInitials ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Diperiksa ({j.supervisorInitials})</span>
                              </>
                            ) : (
                              <span>Menunggu Paraf Pembina</span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="mt-4 hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-2.5 pr-3 font-semibold">Tanggal & Hari</th>
                      <th className="py-2.5 pr-3 font-semibold">Tanaman & Tahap</th>
                      <th className="py-2.5 pr-3 font-semibold">Petugas & Pencatat</th>
                      <th className="py-2.5 pr-3 font-semibold">Cuaca & Kegiatan</th>
                      <th className="py-2.5 pr-3 font-semibold">Masalah & Tindakan</th>
                      <th className="py-2.5 pr-3 font-semibold">Foto Galeri</th>
                      <th className="py-2.5 pr-3 font-semibold">Paraf Pembina</th>
                      {(permissions.canDeleteJournalOrPhoto || permissions.canEditOwnJournal) && (
                        <th className="py-2.5 font-semibold text-right">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleJournals.map((j) => {
                      const acts = [
                        j.activities.siramPagi && 'Siram pagi',
                        j.activities.siramSore && 'Siram sore',
                        j.activities.gulma && 'Gulma',
                        j.activities.pupuk && 'Pupuk',
                        j.activities.hama && 'Hama',
                      ]
                        .filter(Boolean)
                        .join(', ');
                      const plantName = plantMap.get(j.plantId) ?? j.plantId;
                      const attachedPhoto = j.photoId ? photoMap.get(j.photoId) : undefined;
                      return (
                        <tr key={j.id} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-3 whitespace-nowrap align-top">
                            <div className="font-mono tabular-nums font-medium text-slate-900">
                              {j.date}
                            </div>
                            <div className="text-xs text-slate-500">
                              {j.dayName} · Minggu ke-{j.weekNumber}
                            </div>
                            {j.groupId && (
                              <div className="text-[11px] font-medium text-emerald-800 mt-0.5">
                                {j.groupId}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3 align-top">
                            <div className="font-medium text-slate-900">{plantName}</div>
                            <div className="text-xs text-slate-500">{j.stage}</div>
                          </td>
                          <td className="py-3 pr-3 align-top">
                            <div className="text-slate-800">{j.petugas.join(', ') || 'Tim Piket'}</div>
                            <div className="text-xs text-slate-500">
                              Pencatat: {j.recorderName || 'Sekretaris IRMA'}
                            </div>
                          </td>
                          <td className="py-3 pr-3 align-top">
                            <div className="font-medium text-slate-800">
                              {j.weather} · {j.documented ? 'Terdokumentasi' : 'Tanpa foto'}
                            </div>
                            <div className="text-xs text-slate-500">{acts || 'Observasi rutin'}</div>
                          </td>
                          <td className="py-3 pr-3 align-top">
                            <div className="text-slate-700">{j.issueAndAction || '-'}</div>
                          </td>
                          <td className="py-3 pr-3 align-top">
                            {attachedPhoto ? (
                              <button
                                type="button"
                                onClick={onOpenGallery}
                                title="Buka foto di Galeri"
                                className="group inline-flex items-center gap-2 text-left"
                              >
                                <img
                                  src={attachedPhoto.imageUrl}
                                  alt={attachedPhoto.caption}
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                                <span className="text-xs font-medium text-emerald-800 group-hover:underline whitespace-nowrap">
                                  Galeri →
                                </span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {j.documented ? 'Tercatat' : '-'}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-3 align-top">
                            {permissions.canParafJournal ? (
                              <button
                                type="button"
                                disabled={togglingParafId === j.id}
                                onClick={() => void handleToggleParaf(j.id)}
                                aria-label={
                                  j.supervisorInitials
                                    ? `Batalkan paraf Pembina untuk jurnal ${plantName} tanggal ${j.date}`
                                    : `Beri paraf Pembina untuk jurnal ${plantName} tanggal ${j.date}`
                                }
                                title={
                                  j.supervisorInitials
                                    ? 'Klik untuk membatalkan paraf Pembina'
                                    : 'Klik untuk menandai sudah diperiksa / diberi paraf Pembina'
                                }
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                  j.supervisorInitials
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                }`}
                              >
                                {j.supervisorInitials ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>
                                      {togglingParafId === j.id
                                        ? '...'
                                        : `Paraf (${j.supervisorInitials})`}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>{togglingParafId === j.id ? '...' : 'Beri Paraf'}</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                                  j.supervisorInitials
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-slate-200 bg-slate-50 text-slate-600'
                                }`}
                              >
                                {j.supervisorInitials ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>Paraf ({j.supervisorInitials})</span>
                                  </>
                                ) : (
                                  <span>Belum Paraf</span>
                                )}
                              </span>
                            )}
                          </td>
                          {(permissions.canDeleteJournalOrPhoto || permissions.canEditOwnJournal) && (
                            <td className="py-3 text-right align-top">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {permissions.canEditOwnJournal &&
                                  (!j.supervisorInitials ? (
                                    <button
                                      type="button"
                                      onClick={() => onEditJournal(j)}
                                      className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                                    >
                                      <Pencil className="w-3 h-3" aria-hidden="true" />
                                      Edit Jurnal
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                                      <Lock className="w-3 h-3" aria-hidden="true" />
                                      Terkunci
                                    </span>
                                  ))}
                                {permissions.canDeleteJournalOrPhoto &&
                                  (confirmDeleteJournalId === j.id ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={deletingJournalId === j.id}
                                        onClick={() => void handleConfirmDeleteJournal(j.id)}
                                        className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                                      >
                                        {deletingJournalId === j.id ? '...' : 'Yakin'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteJournalId(null)}
                                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteJournalId(j.id)}
                                      aria-label={`Hapus jurnal harian ${plantName} tanggal ${j.date}`}
                                      className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                                    >
                                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                                      Hapus
                                    </button>
                                  ))}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {/* SECTION 2: Rekap Pertumbuhan Tanaman Sampel */}
      {showGrowth && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <LineChart className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  Rekap Pertumbuhan Tanaman Sampel
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Rekap mingguan tinggi 3 tanaman sampel (cm), selisih pertambahan tinggi, jumlah daun, dan kondisi umum tanaman
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StyledSelect
                  compact
                  wrapperClassName="min-w-[165px]"
                  value={filterGrowthPlant}
                  onChange={(e) => setFilterGrowthPlant(e.target.value)}
                  aria-label="Filter rekap pertumbuhan berdasarkan tanaman"
                >
                  <option value="ALL">Semua Tanaman</option>
                  {state.plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </StyledSelect>
                {permissions.canCreateJournal && (
                  <button
                    type="button"
                    onClick={onOpenQuickLog}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-800 to-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-emerald-900 hover:to-emerald-800 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer transition-all"
                  >
                    <NotebookPen className="w-4 h-4" aria-hidden="true" />
                    Catat Pengukuran Baru
                  </button>
                )}
              </div>
            </div>

            {plantGrowthSummaries.length > 0 && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100 border-b border-slate-100 pb-4">
                {plantGrowthSummaries.map((item) => (
                  <div key={item.plant.id} className="py-3 md:py-1 md:px-4 first:md:pl-0 last:md:pr-0">
                    <div className="text-xs text-slate-500">
                      {item.plant.name} · {item.plant.plotName}
                    </div>
                    {item.latestAvg !== null ? (
                      <>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="text-xl font-bold font-mono tabular-nums text-slate-900">
                            {item.latestAvg.toFixed(1)} cm
                          </span>
                          <span className="text-xs font-mono tabular-nums text-emerald-700 font-medium">
                            {item.totalGain !== null && item.totalGain > 0
                              ? `+${item.totalGain.toFixed(1)} cm total`
                              : 'Pengukuran awal'}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-600 font-mono tabular-nums">
                          {item.latestLeaves} daun · Minggu ke-{item.latestWeek} · {item.count} kali ukur
                        </div>
                      </>
                    ) : (
                      <div className="mt-1 text-xs text-slate-400">
                        Belum ada data pengukuran sampel
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {growthRecapRows.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Belum ada data pengukuran pertumbuhan untuk tanaman yang dipilih.
              </div>
            ) : (
              <>
                <div className="mt-4 md:hidden divide-y divide-slate-100">
                  {growthRecapRows.map((row) => {
                    const plantName = plantMap.get(row.plantId) ?? row.plantId;
                    return (
                      <div key={row.id} className="py-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900">
                              {plantName} · Minggu ke-{row.weekNumber}
                            </div>
                            <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                              {row.date} · {row.stage}
                            </div>
                          </div>
                          {permissions.canDeleteJournalOrPhoto &&
                            (confirmDeleteGrowthId === row.id ? (
                              <div className="inline-flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={deletingGrowthId === row.id}
                                  onClick={() => void handleConfirmDeleteGrowth(row.id)}
                                  className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                                >
                                  {deletingGrowthId === row.id ? '...' : 'Yakin'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteGrowthId(null)}
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGrowthId(row.id)}
                                aria-label={`Hapus rekap pertumbuhan ${plantName} tanggal ${row.date}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0 min-h-[36px]"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Hapus
                              </button>
                            ))}
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center font-mono tabular-nums">
                          <div>
                            <div className="text-[11px] text-slate-500">Sampel 1–3</div>
                            <div className="text-xs font-semibold text-slate-900 mt-0.5">
                              {row.sample1Cm.toFixed(1)} / {row.sample2Cm.toFixed(1)} / {row.sample3Cm.toFixed(1)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Rata-rata</div>
                            <div className="text-xs font-semibold text-emerald-800 mt-0.5">
                              {row.avgCm.toFixed(1)} cm{' '}
                              <span className="font-normal">
                                ({row.deltaCm === null ? 'Awal' : `${row.deltaCm >= 0 ? '+' : ''}${row.deltaCm.toFixed(1)}`})
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Jml Daun</div>
                            <div className="text-xs font-semibold text-slate-900 mt-0.5">
                              {row.leafCount} helai
                            </div>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600">
                          <span className="font-medium text-slate-800">Kondisi:</span> {row.condition}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2.5 pr-3 font-semibold">Minggu & Tanggal</th>
                        <th className="py-2.5 pr-3 font-semibold">Tanaman</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Sampel 1 (cm)</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Sampel 2 (cm)</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Sampel 3 (cm)</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Rata-rata & Selisih</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Jml Daun</th>
                        <th className="py-2.5 pr-3 font-semibold">Kondisi Umum</th>
                        {permissions.canDeleteJournalOrPhoto && (
                          <th className="py-2.5 font-semibold text-right">Aksi</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {growthRecapRows.map((row) => {
                        const plantName = plantMap.get(row.plantId) ?? row.plantId;
                        return (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-3 whitespace-nowrap align-top">
                              <div className="font-semibold text-slate-900">
                                Minggu ke-{row.weekNumber}
                              </div>
                              <div className="text-xs font-mono tabular-nums text-slate-500">
                                {row.date}
                              </div>
                            </td>
                            <td className="py-3 pr-3 align-top">
                              <div className="font-medium text-slate-900">{plantName}</div>
                              <div className="text-xs text-slate-500">{row.stage}</div>
                            </td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap align-top">
                              {row.sample1Cm.toFixed(1)}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap align-top">
                              {row.sample2Cm.toFixed(1)}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap align-top">
                              {row.sample3Cm.toFixed(1)}
                            </td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums whitespace-nowrap align-top">
                              <div className="font-semibold text-emerald-800">
                                {row.avgCm.toFixed(1)} cm
                              </div>
                              <div
                                className={`text-xs ${
                                  row.deltaCm === null
                                    ? 'text-slate-400'
                                    : row.deltaCm >= 0
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                }`}
                              >
                                {row.deltaCm === null
                                  ? 'Awal'
                                  : `${row.deltaCm >= 0 ? '+' : ''}${row.deltaCm.toFixed(1)} cm`}
                              </div>
                            </td>
                            <td className="py-3 pr-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap align-top">
                              {row.leafCount} helai
                            </td>
                            <td className="py-3 pr-3 align-top text-slate-700">{row.condition}</td>
                            {permissions.canDeleteJournalOrPhoto && (
                              <td className="py-3 text-right align-top">
                                {confirmDeleteGrowthId === row.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingGrowthId === row.id}
                                      onClick={() => void handleConfirmDeleteGrowth(row.id)}
                                      className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                                    >
                                      {deletingGrowthId === row.id ? '...' : 'Yakin'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteGrowthId(null)}
                                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteGrowthId(row.id)}
                                    aria-label={`Hapus rekap pertumbuhan ${plantName} tanggal ${row.date}`}
                                    className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    Hapus
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <GrowthCharts journals={state.journals} plants={state.plants} />
        </div>
      )}
    </div>
  );
};
