import React, {useMemo, useState} from 'react';
import {FileDown, FileSpreadsheet, Plus, Sprout, Trash2} from 'lucide-react';
import {
  exportHarvestsExcel,
  exportJournalsExcel,
  exportMonthlyProgressPdf,
} from '../lib/exports';
import type {RolePermissions} from '../lib/rbac';
import type {GardenState, HarvestRecord} from '../types/garden';
import {StyledSelect} from './ui/StyledSelect';

interface HarvestSectionProps {
  state: GardenState;
  permissions: RolePermissions;
  onAddHarvest: (harvest: HarvestRecord, autoIncomeRupiah?: number) => Promise<void>;
  onDeleteHarvest: (id: string) => Promise<void>;
  onOpenFinance: () => void;
}

export const HarvestSection: React.FC<HarvestSectionProps> = ({
  state,
  permissions,
  onAddHarvest,
  onDeleteHarvest,
  onOpenFinance,
}) => {
  const [selectedPdfMonth, setSelectedPdfMonth] = useState('ALL');
  const monthOptions = useMemo(() => {
    const currentMonth = new Date().toISOString().slice(0, 7);
    const set = new Set<string>([
      currentMonth,
      ...state.harvests.map((h) => h.monthKey).filter(Boolean),
      ...state.journals.map((j) => j.date.slice(0, 7)).filter(Boolean),
    ]);
    return Array.from(set).sort().reverse();
  }, [state.harvests, state.journals]);

  const [hDate, setHDate] = useState(new Date().toISOString().slice(0, 10));
  const [hCycle, setHCycle] = useState(2);
  const [hPlantId, setHPlantId] = useState(state.plants[0]?.id ?? 'plant-selada');
  const [hQty, setHQty] = useState('15');
  const [hWeight, setHWeight] = useState('1850');
  const [hQuality, setHQuality] = useState<'Baik' | 'Sedang' | 'Kurang'>('Baik');
  const [hUtil, setHUtil] = useState<'Dijual' | 'Dibagikan' | 'Diolah'>('Dijual');
  const [hOfficer, setHOfficer] = useState('Rifqii Nadhir F. N.');
  const [hNotes, setHNotes] = useState('Panen pagi dengan pisau bersih, dicuci & ditiriskan');
  const [hAutoIncome, setHAutoIncome] = useState('65000');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [confirmDeleteHarvestId, setConfirmDeleteHarvestId] = useState<string | null>(null);
  const [deletingHarvestId, setDeletingHarvestId] = useState<string | null>(null);

  const handleConfirmDeleteHarvest = async (id: string) => {
    setDeletingHarvestId(id);
    try {
      await onDeleteHarvest(id);
      setConfirmDeleteHarvestId(null);
    } finally {
      setDeletingHarvestId(null);
    }
  };

  const monthlyStats = useMemo(() => {
    const map = new Map<string, {month: string; grams: number; plants: number; count: number}>();
    for (const h of state.harvests) {
      const existing = map.get(h.monthKey) ?? {
        month: h.monthKey,
        grams: 0,
        plants: 0,
        count: 0,
      };
      existing.grams += h.weightGrams;
      existing.plants += h.quantityPlants;
      existing.count += 1;
      map.set(h.monthKey, existing);
    }
    return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
  }, [state.harvests]);

  const maxMonthlyGrams = useMemo(
    () => Math.max(...monthlyStats.map((m) => m.grams), 1000),
    [monthlyStats],
  );

  const handleHarvestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const plant = state.plants.find((p) => p.id === hPlantId);
    const harvest: HarvestRecord = {
      id: `h-${Date.now()}`,
      date: hDate,
      monthKey: hDate.slice(0, 7),
      cycle: Number(hCycle) || 1,
      plantId: hPlantId,
      plantName: plant?.name ?? 'Sayuran Kebun',
      quantityPlants: parseInt(hQty, 10) || 0,
      weightGrams: parseInt(hWeight, 10) || 0,
      quality: hQuality,
      utilization: hUtil,
      officer: hOfficer,
      notes: hNotes,
    };
    const autoIncome = hUtil === 'Dijual' ? parseInt(hAutoIncome, 10) || 0 : 0;
    await onAddHarvest(harvest, autoIncome);
    setHNotes('');
    setSavedNotice(
      autoIncome > 0
        ? `Panen ${harvest.plantName} tercatat & pemasukan Rp ${autoIncome.toLocaleString('id-ID')} otomatis masuk ke Buku Kas.`
        : `Data panen ${harvest.plantName} berhasil disimpan.`,
    );
    setTimeout(() => setSavedNotice(null), 5000);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
          Hasil Panen & Produktivitas Kebun
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Rekap hasil panen per siklus dan bulan, pencatatan otomatis panen lapangan, serta ekspor PDF/Excel (.xlsx) resmi
        </p>
      </div>

      {/* Export & Monthly PDF Banner */}
      {permissions.canExportReports && (
        <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Ekspor Laporan Progres Bulanan (PDF) &amp; Data Panen (Excel .xlsx)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Unduh laporan resmi siap paraf Pembina atau ekspor tabel jurnal dan panen dalam format Excel (.xlsx)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StyledSelect
                compact
                wrapperClassName="min-w-[140px]"
                value={selectedPdfMonth}
                onChange={(e) => setSelectedPdfMonth(e.target.value)}
                aria-label="Pilih bulan laporan PDF"
                className="font-mono"
              >
                <option value="ALL">Semua Periode</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </StyledSelect>
              <button
                type="button"
                onClick={() => exportMonthlyProgressPdf(state, selectedPdfMonth)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap min-h-[40px]"
              >
                <FileDown className="w-4 h-4" aria-hidden="true" />
                Unduh PDF Bulanan
              </button>
              <button
                type="button"
                onClick={() => exportJournalsExcel(state)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[40px]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                Excel Jurnal
              </button>
              <button
                type="button"
                onClick={() => exportHarvestsExcel(state)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[40px]"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                Excel Panen
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Monthly Harvest Productivity Chart & Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`${
            permissions.canCreateHarvest ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6`}
        >
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Sprout className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Statistik Hasil Panen Bulanan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Produktivitas bobot panen (gram) dan jumlah tanaman yang dipanen per bulan
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {monthlyStats.map((m) => {
              const pct = Math.max(8, Math.round((m.grams / maxMonthlyGrams) * 100));
              return (
                <div key={m.month} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-slate-900">{m.month}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {(m.grams / 1000).toFixed(2)} kg ({m.grams.toLocaleString('id-ID')} g) · {m.plants} tanaman
                    </span>
                  </div>
                  <div className="w-full h-6 bg-slate-100 rounded-md overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 rounded-md transition-all duration-300"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Mobile Card View for Harvests */}
          <div className="mt-6 pt-4 border-t border-slate-100 md:hidden divide-y divide-slate-100">
            {state.harvests.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Belum ada data panen tercatat. Gunakan formulir di bawah untuk mencatat panen baru.
              </div>
            ) : (
              state.harvests.map((h) => (
                <div key={h.id} className="py-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{h.plantName}</div>
                      <div className="text-xs font-mono tabular-nums text-slate-500">
                        {h.date} · {h.quantityPlants} tanam · {h.weightGrams.toLocaleString('id-ID')} g
                      </div>
                    </div>
                    {permissions.canDeleteHarvestOrFinance &&
                      (confirmDeleteHarvestId === h.id ? (
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={deletingHarvestId === h.id}
                            onClick={() => void handleConfirmDeleteHarvest(h.id)}
                            className="rounded-lg bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                          >
                            {deletingHarvestId === h.id ? '...' : 'Yakin'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteHarvestId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteHarvestId(h.id)}
                          aria-label={`Hapus data panen ${h.plantName} tanggal ${h.date}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 shrink-0 min-h-[36px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Hapus
                        </button>
                      ))}
                  </div>
                  <div className="text-xs text-slate-600">
                    {h.quality} · {h.utilization} · Petugas: {h.officer}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Table View for Harvests */}
          <div className="mt-6 pt-4 border-t border-slate-100 hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Tanggal</th>
                  <th className="py-2 pr-3 font-semibold">Tanaman</th>
                  <th className="py-2 pr-3 font-semibold text-right">Jml / Berat</th>
                  <th className="py-2 pr-3 font-semibold">Kualitas · Guna</th>
                  <th className="py-2 pr-3 font-semibold">Petugas</th>
                  {permissions.canDeleteHarvestOrFinance && (
                    <th className="py-2 font-semibold text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.harvests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={permissions.canDeleteHarvestOrFinance ? 6 : 5}
                      className="py-6 text-center text-xs text-slate-500"
                    >
                      Belum ada data panen tercatat.
                    </td>
                  </tr>
                ) : (
                  state.harvests.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {h.date}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{h.plantName}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {h.quantityPlants} · {h.weightGrams.toLocaleString('id-ID')} g
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">
                        {h.quality} · {h.utilization}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{h.officer}</td>
                      {permissions.canDeleteHarvestOrFinance && (
                        <td className="py-2.5 text-right">
                          {confirmDeleteHarvestId === h.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingHarvestId === h.id}
                                onClick={() => void handleConfirmDeleteHarvest(h.id)}
                                className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                              >
                                {deletingHarvestId === h.id ? '...' : 'Yakin'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteHarvestId(null)}
                                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteHarvestId(h.id)}
                              aria-label={`Hapus data panen ${h.plantName} tanggal ${h.date}`}
                              className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              Hapus
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Automatic Harvest Logging Form */}
        {permissions.canCreateHarvest && (
          <form
            onSubmit={handleHarvestSubmit}
            className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6 space-y-4"
          >
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-base font-semibold text-slate-900">
              Pencatatan Panen Otomatis
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Panen pagi hari dengan alat bersih, cuci, tiriskan, timbang dalam gram, lalu catat
            </p>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span>{savedNotice}</span>
              <button
                type="button"
                onClick={onOpenFinance}
                className="font-semibold underline whitespace-nowrap shrink-0"
              >
                Buka Kas →
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700">
              Tanggal Panen
              <input
                type="date"
                required
                value={hDate}
                onChange={(e) => setHDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Siklus ke-
              <input
                type="number"
                min={1}
                required
                value={hCycle}
                onChange={(e) => setHCycle(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Jenis Tanaman
            <StyledSelect
              wrapperClassName="mt-1"
              value={hPlantId}
              onChange={(e) => setHPlantId(e.target.value)}
            >
              {state.plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.plotName})
                </option>
              ))}
            </StyledSelect>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700">
              Jumlah Tanaman Dipanen
              <input
                type="number"
                min={1}
                required
                value={hQty}
                onChange={(e) => setHQty(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Berat Total (gram)
              <input
                type="number"
                min={1}
                required
                value={hWeight}
                onChange={(e) => setHWeight(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-700">
              Kualitas Panen
              <StyledSelect
                wrapperClassName="mt-1"
                value={hQuality}
                onChange={(e) => setHQuality(e.target.value as 'Baik' | 'Sedang' | 'Kurang')}
              >
                <option value="Baik">Baik</option>
                <option value="Sedang">Sedang</option>
                <option value="Kurang">Kurang</option>
              </StyledSelect>
            </label>
            <label className="text-xs font-medium text-slate-700">
              Pemanfaatan
              <StyledSelect
                wrapperClassName="mt-1"
                value={hUtil}
                onChange={(e) => setHUtil(e.target.value as 'Dijual' | 'Dibagikan' | 'Diolah')}
              >
                <option value="Dijual">Dijual (masuk Kas)</option>
                <option value="Dibagikan">Dibagikan</option>
                <option value="Diolah">Diolah</option>
              </StyledSelect>
            </label>
          </div>

          {hUtil === 'Dijual' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-emerald-900">
                Total Hasil Penjualan Otomatis ke Kas Bendahara (Rp)
                <input
                  type="number"
                  min={0}
                  value={hAutoIncome}
                  onChange={(e) => setHAutoIncome(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-emerald-300 bg-emerald-50/40 px-3 py-2 text-sm font-mono"
                />
              </label>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Otomatis dicatat di tab Kas Bendahara</span>
                <button
                  type="button"
                  onClick={onOpenFinance}
                  className="font-medium text-emerald-800 hover:underline"
                >
                  Lihat Buku Kas →
                </button>
              </div>
            </div>
          )}

          <label className="block text-xs font-medium text-slate-700">
            Petugas Panen
            <input
              type="text"
              required
              value={hOfficer}
              onChange={(e) => setHOfficer(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700">
            Catatan Tambahan
            <input
              type="text"
              value={hNotes}
              onChange={(e) => setHNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-900 min-h-[44px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Simpan Hasil Panen
          </button>
          </form>
        )}
      </section>
    </div>
  );
};
