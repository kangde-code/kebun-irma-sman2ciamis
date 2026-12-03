import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Copy,
  FileDown,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  exportFinancesCsv,
  exportHarvestsCsv,
  exportJournalsCsv,
  exportMonthlyProgressPdf,
  exportOfficialJournalPdf,
} from '../lib/exports';
import {
  buildDynamicReflectionFromState,
  REFLECTION_FIELD_OPTIONS,
  REFLECTION_PACKETS,
} from '../lib/reflectionPresets';
import {getIrmaRosterGroups} from '../lib/roster';
import type {CycleReflection, GardenState, WeeklyReportLog} from '../types/garden';

interface ReportSectionProps {
  state: GardenState;
  onLogWeeklyReport: (report: WeeklyReportLog) => Promise<void>;
  onDeleteWeeklyReport: (id: string) => Promise<void>;
  onUpdateReflection: (reflection: CycleReflection) => Promise<void>;
}

export const ReportSection: React.FC<ReportSectionProps> = ({
  state,
  onLogWeeklyReport,
  onDeleteWeeklyReport,
  onUpdateReflection,
}) => {
  const rosterGroups = useMemo(() => getIrmaRosterGroups(state), [state]);
  const defaultRecorder =
    rosterGroups[1]?.options[0] ?? rosterGroups[0]?.options[0] ?? 'Rifqii Nadhir F. N. (XII F6)';

  const [rWeek, setRWeek] = useState(5);
  const [rDateRange, setRDateRange] = useState('30 Nov – 6 Des 2026');
  const [rRecorder, setRRecorder] = useState<string>(defaultRecorder);
  const [customRecorder, setCustomRecorder] = useState<string>('');
  const [rReflection, setRReflection] = useState(
    'Anggota piket aktif menyiram pagi/sore dan mencatat pengukuran sampel dengan jujur (Bener & Singer).',
  );
  const [rIgLink, setRIgLink] = useState('https://instagram.com/irma.sman2ciamis');
  const [copiedReport, setCopiedReport] = useState(false);
  const [savedLogFeedback, setSavedLogFeedback] = useState(false);
  const [selectedPdfMonth, setSelectedPdfMonth] = useState('2026-11');

  const [cycleForm, setCycleForm] = useState<CycleReflection>(state.cycleReflection);
  const [savedReflection, setSavedReflection] = useState(false);
  const [confirmDeleteReportId, setConfirmDeleteReportId] = useState<string | null>(null);
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null);

  useEffect(() => {
    setCycleForm(state.cycleReflection);
  }, [state.cycleReflection]);

  const handleConfirmDeleteReport = async (id: string) => {
    setDeletingReportId(id);
    try {
      await onDeleteWeeklyReport(id);
      setConfirmDeleteReportId(null);
    } finally {
      setDeletingReportId(null);
    }
  };

  const effectiveRecorder = rRecorder === '__OTHER__' ? customRecorder.trim() || 'Anggota IRMA' : rRecorder;

  const generatedReportText = useMemo(() => {
    const weekLogs = state.journals.filter((j) => j.weekNumber === rWeek);
    const latest = weekLogs[weekLogs.length - 1] ?? state.journals[state.journals.length - 1];
    const avgHeight = latest
      ? ((latest.sample1Cm + latest.sample2Cm + latest.sample3Cm) / 3).toFixed(1)
      : '-';
    const totalBalance = state.finances.reduce((acc, f) => acc + f.income - f.expense, 0);
    const totalHarvestKg = (
      state.harvests.reduce((acc, h) => acc + h.weightGrams, 0) / 1000
    ).toFixed(2);

    return [
      `*LAPORAN MINGGUAN KEBUN EKSKUL IRMA NURUL IHSAN*`,
      `SMA Negeri 2 Ciamis · Minggu ke-${rWeek} (${rDateRange})`,
      `Nama Pencatat: ${effectiveRecorder}`,
      ``,
      `*1. Perkembangan Tanaman:*`,
      `- Pengamatan minggu ini: ${weekLogs.length} catatan jurnal`,
      `- Tinggi rata-rata sampel terakhir: ${avgHeight} cm (${latest?.leafCount ?? '-'} helai daun)`,
      `- Kondisi terakhir: ${latest?.condition ?? 'Terpantau baik'}`,
      `- Masalah & Tindakan: ${latest?.issueAndAction ?? 'Nihil'}`,
      ``,
      `*2. Produktivitas & Kas:*`,
      `- Akumulasi panen: ${totalHarvestKg} kg (${state.harvests.length} kali panen)`,
      `- Saldo kas kebun saat ini: Rp ${totalBalance.toLocaleString('id-ID')}`,
      ``,
      `*3. Refleksi Panca Waluya:*`,
      `${rReflection}`,
      ``,
      `Dokumentasi IG: ${rIgLink}`,
      `Pembina: ${state.metadata.advisors.join(', ')}`,
    ].join('\n');
  }, [state, rWeek, rDateRange, effectiveRecorder, rReflection, rIgLink]);

  const buildReportRecord = (sentVia: string): WeeklyReportLog => ({
    id: `wr-${Date.now()}`,
    weekNumber: rWeek,
    dateRange: rDateRange,
    recorderName: effectiveRecorder,
    pancaWaluyaReflection: rReflection,
    instagramLink: rIgLink,
    summaryText: generatedReportText.slice(0, 220),
    sentVia,
    sentAt: new Date().toISOString(),
  });

  const handleSaveReportOnly = async () => {
    await onLogWeeklyReport(buildReportRecord('Tercatat di Jurnal Aplikasi'));
    setSavedLogFeedback(true);
    setTimeout(() => setSavedLogFeedback(false), 3000);
  };

  const handleDispatchWhatsApp = async () => {
    const encoded = encodeURIComponent(generatedReportText);
    const waUrl = `https://wa.me/?text=${encoded}`;
    await onLogWeeklyReport(buildReportRecord('WhatsApp Grup Koordinasi'));
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Laporan Mingguan Kebun IRMA - Minggu ke-${rWeek}`,
          text: generatedReportText,
        });
        await onLogWeeklyReport(buildReportRecord('Bagikan Perangkat'));
      } catch {
        // cancelled
      }
    } else {
      await handleCopyReport();
    }
  };

  const handleCopyReport = async () => {
    await navigator.clipboard.writeText(generatedReportText);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 3000);
  };

  const handleSaveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateReflection(cycleForm);
    setSavedReflection(true);
    setTimeout(() => setSavedReflection(false), 3000);
  };

  const applyReflectionPreset = async (next: CycleReflection) => {
    setCycleForm(next);
    await onUpdateReflection(next);
    setSavedReflection(true);
    setTimeout(() => setSavedReflection(false), 3000);
  };

  const handleFieldPresetSelect = async (key: keyof CycleReflection, value: string) => {
    if (!value) return;
    const next = {...cycleForm, [key]: value};
    setCycleForm(next);
    await onUpdateReflection(next);
    setSavedReflection(true);
    setTimeout(() => setSavedReflection(false), 2500);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Output PDF Jurnal Resmi Format Upload + Laporan Bulanan + CSV */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Unduh Output Jurnal Resmi IRMA (PDF) & Ekspor Data
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menghasilkan buku PDF lengkap sesuai format Jurnal Harian Kebun Ekskul IRMA (Halaman Identitas, Jadwal Piket, Jurnal Mingguan, Rekap Pertumbuhan, Panen, Penjualan, Log Instagram, dan Refleksi Akhir Siklus) langsung dari input laporan aplikasi ini
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportOfficialJournalPdf(state)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-900 whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              Unduh PDF Jurnal Resmi IRMA
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={selectedPdfMonth}
                onChange={(e) => setSelectedPdfMonth(e.target.value)}
                aria-label="Pilih bulan laporan progres"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono text-slate-700"
              >
                <option value="2026-09">2026-09</option>
                <option value="2026-10">2026-10</option>
                <option value="2026-11">2026-11</option>
                <option value="ALL">Semua</option>
              </select>
              <button
                type="button"
                onClick={() => exportMonthlyProgressPdf(state, selectedPdfMonth)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                PDF Bulanan
              </button>
            </div>

            <button
              type="button"
              onClick={() => exportJournalsCsv(state)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              CSV Jurnal
            </button>
            <button
              type="button"
              onClick={() => exportHarvestsCsv(state)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              CSV Panen
            </button>
            <button
              type="button"
              onClick={() => exportFinancesCsv(state)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              CSV Kas
            </button>
          </div>
        </div>
      </section>

      {/* Weekly Report Form with Nama Pencatat Dropdown (Members & Pembina) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Send className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Input Laporan Mingguan & Kirim ke Grup Koordinasi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih nama pencatat dari daftar anggota IRMA atau Pembina, simpan ke jurnal PDF, atau kirim langsung ke WhatsApp grup
            </p>
          </div>
          {savedLogFeedback && (
            <span className="text-xs font-medium text-emerald-700">
              Laporan mingguan tersimpan ke jurnal
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <label className="block text-xs font-medium text-slate-700">
              Nama Pencatat Laporan (Anggota IRMA / Pembina)
              <select
                value={rRecorder}
                onChange={(e) => setRRecorder(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-700 focus:outline-none"
              >
                {rosterGroups.map((group) => (
                  <optgroup key={group.groupLabel} label={group.groupLabel}>
                    {group.options.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <option value="__OTHER__">Lainnya (Ketik nama manual)</option>
              </select>
            </label>

            {rRecorder === '__OTHER__' && (
              <label className="block text-xs font-medium text-slate-700">
                Ketik Nama Pencatat
                <input
                  type="text"
                  required
                  placeholder="Nama lengkap & kelas/jabatan"
                  value={customRecorder}
                  onChange={(e) => setCustomRecorder(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-slate-700">
                Minggu ke-
                <input
                  type="number"
                  min={1}
                  value={rWeek}
                  onChange={(e) => setRWeek(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </label>
              <label className="text-xs font-medium text-slate-700">
                Rentang Tanggal
                <input
                  type="text"
                  value={rDateRange}
                  onChange={(e) => setRDateRange(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              Refleksi Mingguan (Panca Waluya)
              <textarea
                rows={3}
                value={rReflection}
                onChange={(e) => setRReflection(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Tautan Unggahan Instagram Mingguan
              <input
                type="url"
                value={rIgLink}
                onChange={(e) => setRIgLink(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveReportOnly}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Simpan ke Jurnal
              </button>
              <button
                type="button"
                onClick={handleDispatchWhatsApp}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-900"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Kirim ke Grup WhatsApp
              </button>
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                Bagikan
              </button>
              <button
                type="button"
                onClick={handleCopyReport}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedReport ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedReport ? 'Tersalin' : 'Salin Teks'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div>
              <div className="text-xs font-medium text-slate-600 mb-1.5">
                Pratinjau Pesan Grup Koordinasi
              </div>
              <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-800 font-sans leading-relaxed">
                {generatedReportText}
              </pre>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-800 mb-2">
                Riwayat Laporan Mingguan Tercatat
              </div>
              {state.weeklyReports.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                  Belum ada riwayat laporan mingguan tercatat. Simpan laporan baru melalui formulir di samping.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-4">
                  {state.weeklyReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="py-3 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-slate-900">
                          Minggu ke-{rep.weekNumber} ({rep.dateRange})
                        </span>
                        <span className="text-slate-600">
                          {' '}
                          · Pencatat: {rep.recorderName || 'Sekretaris IRMA'}
                        </span>
                        <span className="text-slate-500"> · {rep.sentVia}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-slate-500 whitespace-nowrap tabular-nums">
                          {rep.sentAt.slice(0, 10)}
                        </span>
                        {confirmDeleteReportId === rep.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingReportId === rep.id}
                              onClick={() => void handleConfirmDeleteReport(rep.id)}
                              className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                            >
                              {deletingReportId === rep.id ? '...' : 'Yakin Hapus'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReportId(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReportId(rep.id)}
                            aria-label={`Hapus laporan minggu ke-${rep.weekNumber}`}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50/70 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors whitespace-nowrap"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Refleksi Akhir Siklus */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Refleksi Akhir Siklus (Nilai Panca Waluya & Nilai Islam)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih isian otomatis per butir atau terapkan satu paket lengkap tanpa perlu mengetik manual, lalu otomatis tercetak di halaman akhir PDF Jurnal Resmi
            </p>
          </div>
          {savedReflection && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Refleksi tersimpan ke PDF & Cloud
            </span>
          )}
        </div>

        {/* 1-Click Automatic Reflection Presets */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <ListChecks className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            Isian Otomatis Cepat (1 Klik Langsung Terisi & Tersimpan)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void applyReflectionPreset(buildDynamicReflectionFromState(state))}
              className="rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 transition-colors min-h-[40px]"
            >
              Isi Otomatis dari Data Kebun Saat Ini
            </button>
            {REFLECTION_PACKETS.map((packet) => (
              <button
                key={packet.id}
                type="button"
                title={packet.description}
                onClick={() => void applyReflectionPreset(packet.values)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-emerald-700 hover:text-emerald-900 transition-colors min-h-[40px] text-left"
              >
                {packet.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveReflection} className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {REFLECTION_FIELD_OPTIONS.map((item) => {
            const currentValue = cycleForm[item.key];
            const matchedPreset = item.options.find((opt) => opt.value === currentValue);
            const isFullWidth = item.key === 'perbaikanBerikutnya';

            return (
              <div
                key={item.key}
                className={isFullWidth ? 'md:col-span-2 space-y-1.5' : 'space-y-1.5'}
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                  <label
                    htmlFor={`refl-${item.key}`}
                    className="text-xs font-medium text-slate-700"
                  >
                    {item.label}
                  </label>
                </div>

                <select
                  aria-label={`Pilihan otomatis ${item.label}`}
                  value={matchedPreset ? matchedPreset.value : '__CUSTOM__'}
                  onChange={(e) => {
                    if (e.target.value !== '__CUSTOM__') {
                      void handleFieldPresetSelect(item.key, e.target.value);
                    }
                  }}
                  className="w-full rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-xs font-medium text-emerald-950 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="__CUSTOM__">
                    Pilih isian otomatis (atau ubah teks manual di bawah)...
                  </option>
                  {item.options.map((opt) => (
                    <option key={opt.label} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <textarea
                  id={`refl-${item.key}`}
                  rows={2}
                  value={currentValue}
                  onChange={(e) =>
                    setCycleForm({...cycleForm, [item.key]: e.target.value})
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800"
                />
              </div>
            );
          })}
          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Jika mengedit teks secara manual, tekan tombol simpan agar perubahan ikut tercetak di PDF.
            </span>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              Simpan Refleksi Siklus
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
