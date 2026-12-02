import React, {useMemo, useState} from 'react';
import {
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  FileDown,
  LineChart,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import {exportOfficialJournalPdf} from '../lib/exports';
import {requestNotificationPermission, sendGardenNotification} from '../lib/notifications';
import type {GardenState, NotificationSettings, PicketDay} from '../types/garden';
import {GrowthCharts} from './GrowthCharts';

interface JournalScheduleSectionProps {
  state: GardenState;
  onToggleReminder: (id: string) => Promise<void>;
  onUpdateNotifSettings: (settings: NotificationSettings) => Promise<void>;
  onOpenQuickLog: () => void;
  onDeleteJournal: (id: string) => Promise<void>;
}

type JournalSubView = 'ALL' | 'JOURNAL' | 'GROWTH' | 'SCHEDULE';

export const JournalScheduleSection: React.FC<JournalScheduleSectionProps> = ({
  state,
  onToggleReminder,
  onUpdateNotifSettings,
  onOpenQuickLog,
  onDeleteJournal,
}) => {
  const [subView, setSubView] = useState<JournalSubView>('ALL');
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [filterJournalPlant, setFilterJournalPlant] = useState<string>('ALL');
  const [filterGrowthPlant, setFilterGrowthPlant] = useState<string>('ALL');
  const [settings, setSettings] = useState<NotificationSettings>(state.notificationSettings);
  const [confirmDeleteJournalId, setConfirmDeleteJournalId] = useState<string | null>(null);
  const [deletingJournalId, setDeletingJournalId] = useState<string | null>(null);
  const [confirmDeleteGrowthId, setConfirmDeleteGrowthId] = useState<string | null>(null);
  const [deletingGrowthId, setDeletingGrowthId] = useState<string | null>(null);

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

  const handleEnablePush = async () => {
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      const updated = {...settings, pushEnabled: true};
      setSettings(updated);
      await onUpdateNotifSettings(updated);
      await sendGardenNotification(
        'Pengingat Kebun IRMA Aktif',
        'Notifikasi harian penyiraman, jadwal pemupukan, dan pembaruan kesehatan tanaman mingguan aktif.',
      );
      setNotifFeedback('Notifikasi push browser aktif dan uji pengingat telah dikirim.');
    } else {
      setNotifFeedback(
        'Izin notifikasi ditolak browser. Pengingat tetap tampil otomatis di Pusat Pengingat aplikasi.',
      );
    }
    setTimeout(() => setNotifFeedback(null), 5000);
  };

  const handleTestWeeklyHealthPush = async () => {
    const latest = [...state.journals].sort((a, b) => b.date.localeCompare(a.date))[0];
    const avg = latest
      ? ((latest.sample1Cm + latest.sample2Cm + latest.sample3Cm) / 3).toFixed(1)
      : '0';
    const body = latest
      ? `Pembaruan Mingguan (${latest.date}): Rata-rata tinggi ${avg} cm, ${latest.leafCount} daun. Kondisi: ${latest.condition}.`
      : 'Belum ada data pertumbuhan minggu ini.';

    const sent = await sendGardenNotification('Laporan Kesehatan Tanaman IRMA', body, 'weekly-health');
    const updated = {...settings, lastHealthPushSentAt: new Date().toISOString()};
    setSettings(updated);
    await onUpdateNotifSettings(updated);
    setNotifFeedback(
      sent
        ? `Push kesehatan mingguan terkirim: "${body}"`
        : `Simulasi pengingat mingguan tercatat: "${body}"`,
    );
    setTimeout(() => setNotifFeedback(null), 6000);
  };

  const handleSaveScheduleConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateNotifSettings(settings);
    setNotifFeedback('Jadwal pengingat penyiraman & pemupukan disimpan.');
    setTimeout(() => setNotifFeedback(null), 4000);
  };

  const plantMap = useMemo(
    () => new Map(state.plants.map((p) => [p.id, p.name])),
    [state.plants],
  );

  // Separated daily journal list
  const visibleJournals = useMemo(() => {
    return [...state.journals]
      .filter((j) => filterJournalPlant === 'ALL' || j.plantId === filterJournalPlant)
      .sort((a, b) => b.date.localeCompare(a.date) || b.weekNumber - a.weekNumber);
  }, [state.journals, filterJournalPlant]);

  // Separated growth recap rows with per-plant growth delta calculation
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

  // Per-plant growth summary cards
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
  const showSchedule = subView === 'ALL' || subView === 'SCHEDULE';

  return (
    <div className="space-y-8">
      {/* Sub-navigation Switcher separating Jurnal Harian, Rekap Pertumbuhan & Jadwal */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
            Jurnal Harian, Rekap Pertumbuhan & Jadwal Piket
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Catatan aktivitas piket harian dan rekap pengukuran pertumbuhan sampel dipisahkan agar mudah dipantau
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter bagian jurnal dan pertumbuhan"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
        >
          {(
            [
              {id: 'ALL', label: 'Semua'},
              {id: 'JOURNAL', label: 'Jurnal Harian'},
              {id: 'GROWTH', label: 'Rekap Pertumbuhan'},
              {id: 'SCHEDULE', label: 'Jadwal & Pengingat'},
            ] as {id: JournalSubView; label: string}[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subView === tab.id}
              onClick={() => setSubView(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subView === tab.id
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: Jurnal Harian Piket Kebun (Terpisah) */}
      {showJournal && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                Jurnal Harian Piket Kebun
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan kegiatan perawatan harian (siram pagi/sore, gulma, pupuk, hama), petugas piket, cuaca, serta tindakan lapangan
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterJournalPlant}
                onChange={(e) => setFilterJournalPlant(e.target.value)}
                aria-label="Filter jurnal harian berdasarkan tanaman"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
              >
                <option value="ALL">Semua Tanaman</option>
                {state.plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => exportOfficialJournalPdf(state)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh PDF Jurnal Resmi
              </button>
              <button
                type="button"
                onClick={onOpenQuickLog}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Jurnal Harian
              </button>
            </div>
          </div>

          {visibleJournals.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Belum ada catatan jurnal harian untuk tanaman yang dipilih.
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-3 font-semibold">Tanggal & Hari</th>
                    <th className="py-2.5 pr-3 font-semibold">Tanaman & Tahap</th>
                    <th className="py-2.5 pr-3 font-semibold">Petugas & Pencatat</th>
                    <th className="py-2.5 pr-3 font-semibold">Cuaca & Kegiatan</th>
                    <th className="py-2.5 pr-3 font-semibold">Masalah & Tindakan</th>
                    <th className="py-2.5 font-semibold text-right">Aksi</th>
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
                    return (
                      <tr key={j.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 whitespace-nowrap align-top">
                          <div className="font-mono tabular-nums font-medium text-slate-900">
                            {j.date}
                          </div>
                          <div className="text-xs text-slate-500">
                            {j.dayName} · Minggu ke-{j.weekNumber}
                          </div>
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
                        <td className="py-3 text-right align-top">
                          {confirmDeleteJournalId === j.id ? (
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
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: Rekap Pertumbuhan Tanaman Sampel (Terpisah) */}
      {showGrowth && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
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
                <select
                  value={filterGrowthPlant}
                  onChange={(e) => setFilterGrowthPlant(e.target.value)}
                  aria-label="Filter rekap pertumbuhan berdasarkan tanaman"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Semua Tanaman</option>
                  {state.plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onOpenQuickLog}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Catat Pengukuran Baru
                </button>
              </div>
            </div>

            {/* Ringkasan Capaian Pertumbuhan per Varietas */}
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
              <div className="mt-4 overflow-x-auto">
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
                      <th className="py-2.5 font-semibold text-right">Aksi</th>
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
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <GrowthCharts journals={state.journals} plants={state.plants} />
        </div>
      )}

      {/* SECTION 3 & 4: Jadwal Piket & Notifikasi Pengingat */}
      {showSchedule && (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  Jadwal Piket Kebun IRMA Nurul Ihsan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pembagian tugas harian anggota kelas X, XI, dan XII beserta jadwal siram dan pemupukan
                </p>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Hari</th>
                    <th className="py-2.5 pr-4 font-semibold">Petugas Piket</th>
                    <th className="py-2.5 pr-4 font-semibold">Jam Siram</th>
                    <th className="py-2.5 font-semibold">Agenda Khusus / Pemupukan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.picketSchedule.map((row) => (
                    <tr key={row.day} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap align-top">
                        {row.day}
                      </td>
                      <td className="py-3 pr-4 text-slate-700 align-top">
                        {row.members.join(', ')}
                      </td>
                      <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap align-top">
                        {row.wateringMorning} & {row.wateringEvening}
                      </td>
                      <td className="py-3 text-xs align-top">
                        {row.fertilizingDay ? (
                          <span className="font-medium text-emerald-800">
                            Jadwal Pemupukan · {row.fertilizingNote}
                          </span>
                        ) : row.fertilizingNote ? (
                          <span className="text-slate-700">{row.fertilizingNote}</span>
                        ) : (
                          <span className="text-slate-400">Siram & kontrol hama rutin</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <BellRing className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  Notifikasi Pengingat Harian, Pemupukan & Kesehatan Mingguan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pengingat otomatis untuk jadwal siram pagi/sore, pemupukan berkala, dan push update kesehatan tanaman
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleEnablePush}
                  className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap"
                >
                  Aktifkan Push Browser
                </button>
                <button
                  type="button"
                  onClick={handleTestWeeklyHealthPush}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Kirim Push Kesehatan Mingguan
                </button>
              </div>
            </div>

            {notifFeedback && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
                {notifFeedback}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 divide-y divide-slate-100">
                {state.careReminders.map((rem) => (
                  <div key={rem.id} className="py-3 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onToggleReminder(rem.id)}
                      className="flex items-start gap-3 text-left flex-1 min-w-0"
                    >
                      {rem.completedToday ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            rem.completedToday ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {rem.type} — {rem.plantName}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {rem.plotName} · {rem.dueTime} WIB · {rem.frequencyLabel}
                        </div>
                      </div>
                    </button>
                    <span
                      className={`text-xs font-medium whitespace-nowrap ${
                        rem.completedToday ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {rem.completedToday ? 'Selesai' : 'Menunggu'}
                    </span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSaveScheduleConfig}
                className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6 space-y-3"
              >
                <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  Aturan Pengingat Otomatis
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-600">
                    Siram Pagi
                    <input
                      type="time"
                      value={settings.morningWateringTime}
                      onChange={(e) => setSettings({...settings, morningWateringTime: e.target.value})}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Siram Sore
                    <input
                      type="time"
                      value={settings.eveningWateringTime}
                      onChange={(e) => setSettings({...settings, eveningWateringTime: e.target.value})}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-600">
                    Interval Pupuk (hari)
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={settings.fertilizerIntervalDays}
                      onChange={(e) =>
                        setSettings({...settings, fertilizerIntervalDays: Number(e.target.value) || 7})
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Hari Push Kesehatan
                    <select
                      value={settings.weeklyHealthPushDay}
                      onChange={(e) =>
                        setSettings({...settings, weeklyHealthPushDay: e.target.value as PicketDay})
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
                    >
                      {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg border border-emerald-700 bg-emerald-50 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                >
                  Simpan Pengaturan Notifikasi
                </button>
              </form>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
