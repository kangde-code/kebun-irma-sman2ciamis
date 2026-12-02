import React, {useMemo, useState} from 'react';
import {X, Check} from 'lucide-react';
import {getIndonesianDayName} from '../lib/notifications';
import {getIrmaRosterGroups} from '../lib/roster';
import type {DailyJournalEntry, GardenState, GrowthStage, WeatherType} from '../types/garden';

interface QuickLogDrawerProps {
  open: boolean;
  onClose: () => void;
  state: GardenState;
  onSaveJournal: (entry: DailyJournalEntry) => Promise<void>;
}

const STAGES: GrowthStage[] = [
  'Persiapan',
  'Semai',
  'Pindah tanam',
  'Pemeliharaan',
  'Panen',
  'Pengolahan/Pemasaran',
];

export const QuickLogDrawer: React.FC<QuickLogDrawerProps> = ({
  open,
  onClose,
  state,
  onSaveJournal,
}) => {
  const rosterGroups = useMemo(() => getIrmaRosterGroups(state), [state]);
  const defaultRecorder =
    rosterGroups[1]?.options[0] ?? rosterGroups[0]?.options[0] ?? 'Rifqii Nadhir F. N. (XII F6)';

  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [plantId, setPlantId] = useState(state.plants[0]?.id ?? 'plant-selada');
  const [weekNumber, setWeekNumber] = useState(5);
  const [stage, setStage] = useState<GrowthStage>('Pemeliharaan');
  const [weather, setWeather] = useState<WeatherType>('Cerah');
  const [recorderName, setRecorderName] = useState(defaultRecorder);
  const [customRecorder, setCustomRecorder] = useState('');
  const [petugasText, setPetugasText] = useState('Rifqii, Nabila, Zahra, Achmad');
  const [siramPagi, setSiramPagi] = useState(true);
  const [siramSore, setSiramSore] = useState(true);
  const [gulma, setGulma] = useState(false);
  const [pupuk, setPupuk] = useState(false);
  const [hama, setHama] = useState(false);
  const [sample1, setSample1] = useState('18.5');
  const [sample2, setSample2] = useState('17.9');
  const [sample3, setSample3] = useState('19.1');
  const [leafCount, setLeafCount] = useState('16');
  const [condition, setCondition] = useState('Segar, hijau merata');
  const [issueAndAction, setIssueAndAction] = useState('Tidak ada hama, media lembap normal');
  const [documented, setDocumented] = useState(true);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const effectiveRecorder =
    recorderName === '__OTHER__' ? customRecorder.trim() || 'Anggota IRMA' : recorderName;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const dayName = getIndonesianDayName(new Date(`${date}T12:00:00`));
    const isAdvisor = effectiveRecorder.includes('Pembina');
    const entry: DailyJournalEntry = {
      id: `j-${Date.now()}`,
      date,
      dayName,
      weekNumber: Number(weekNumber) || 1,
      stage,
      plantId,
      petugas: petugasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      weather,
      activities: {siramPagi, siramSore, gulma, pupuk, hama},
      sample1Cm: parseFloat(sample1) || 0,
      sample2Cm: parseFloat(sample2) || 0,
      sample3Cm: parseFloat(sample3) || 0,
      leafCount: parseInt(leafCount, 10) || 0,
      condition,
      issueAndAction,
      documented,
      supervisorInitials: isAdvisor ? 'DS' : '',
      recorderName: effectiveRecorder,
      createdAt: new Date().toISOString(),
    };
    await onSaveJournal(entry);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-white h-full overflow-y-auto border-l border-slate-200 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Catat Jurnal Harian Piket</h2>
              <p className="text-xs text-slate-500">
                Tersimpan otomatis secara offline & langsung masuk output PDF Jurnal IRMA
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
              aria-label="Tutup formulir jurnal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form id="quick-journal-form" onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="text-xs font-semibold text-emerald-900 border-b border-slate-100 pb-1.5">
              1. Data Jurnal Harian Piket
            </div>
            <label className="block text-xs font-medium text-slate-700">
              Nama Pencatat (Anggota IRMA / Pembina)
              <select
                value={recorderName}
                onChange={(e) => setRecorderName(e.target.value)}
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
                <option value="__OTHER__">Lainnya (Ketik manual)</option>
              </select>
            </label>

            {recorderName === '__OTHER__' && (
              <label className="block text-xs font-medium text-slate-700">
                Ketik Nama Pencatat
                <input
                  type="text"
                  required
                  value={customRecorder}
                  onChange={(e) => setCustomRecorder(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Tanggal
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Minggu ke-
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Tanaman / Bedengan
                <select
                  value={plantId}
                  onChange={(e) => setPlantId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-700 focus:outline-none"
                >
                  {state.plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.plotName})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Tahap Budidaya
                <select
                  value={stage}
                  onChange={(e) => setStage(e.target.value as GrowthStage)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-700 focus:outline-none"
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Cuaca Hari Ini
                <select
                  value={weather}
                  onChange={(e) => setWeather(e.target.value as WeatherType)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-emerald-700 focus:outline-none"
                >
                  <option value="Cerah">Cerah</option>
                  <option value="Berawan">Berawan</option>
                  <option value="Hujan">Hujan</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Petugas Piket (pisahkan koma)
                <input
                  type="text"
                  required
                  value={petugasText}
                  onChange={(e) => setPetugasText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                />
              </label>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 mb-2">Kegiatan yang Dikerjakan</div>
              <div className="flex flex-wrap gap-2">
                {[
                  {label: 'Siram pagi', checked: siramPagi, set: setSiramPagi},
                  {label: 'Siram sore', checked: siramSore, set: setSiramSore},
                  {label: 'Gulma', checked: gulma, set: setGulma},
                  {label: 'Pupuk', checked: pupuk, set: setPupuk},
                  {label: 'Hama', checked: hama, set: setHama},
                  {label: 'Difoto (Dok.)', checked: documented, set: setDocumented},
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => item.set(!item.checked)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] ${
                      item.checked
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {item.checked && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 text-xs font-semibold text-emerald-900 border-b border-slate-100 pb-1.5">
              2. Pengukuran Rekap Pertumbuhan Sampel
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <label className="block text-xs font-medium text-slate-700">
                Sampel 1 (cm)
                <input
                  type="number"
                  step="0.1"
                  required
                  value={sample1}
                  onChange={(e) => setSample1(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Sampel 2 (cm)
                <input
                  type="number"
                  step="0.1"
                  required
                  value={sample2}
                  onChange={(e) => setSample2(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Sampel 3 (cm)
                <input
                  type="number"
                  step="0.1"
                  required
                  value={sample3}
                  onChange={(e) => setSample3(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Jml Daun
                <input
                  type="number"
                  min={1}
                  required
                  value={leafCount}
                  onChange={(e) => setLeafCount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              Kondisi Tanaman
              <input
                type="text"
                required
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="Contoh: Segar, hijau"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Masalah & Tindakan yang Dilakukan
              <textarea
                rows={2}
                required
                value={issueAndAction}
                onChange={(e) => setIssueAndAction(e.target.value)}
                placeholder="Contoh: 2 daun berlubang ulat; ulat diambil dengan tangan"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
              />
            </label>
          </form>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            form="quick-journal-form"
            disabled={saving}
            className="rounded-lg bg-emerald-800 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Catatan Jurnal'}
          </button>
        </div>
      </div>
    </div>
  );
};
