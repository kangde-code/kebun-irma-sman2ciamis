import React, {useMemo, useState} from 'react';
import {Camera, Check, Sprout, Trash2, Upload, X} from 'lucide-react';
import {getIndonesianDayName} from '../lib/notifications';
import {compressImageFile} from '../lib/offlineDb';
import {getIrmaRosterGroups} from '../lib/roster';
import type {
  CareTaskReminder,
  DailyJournalEntry,
  GardenState,
  GrowthStage,
  HarvestRecord,
  PhotoDocRecord,
  WeatherType,
} from '../types/garden';

interface QuickLogDrawerProps {
  open: boolean;
  onClose: () => void;
  state: GardenState;
  onSaveJournal: (entry: DailyJournalEntry) => Promise<void>;
  onSavePhoto: (photo: PhotoDocRecord) => Promise<void>;
  onSaveHarvest: (harvest: HarvestRecord, autoIncomeRupiah?: number) => Promise<void>;
  onCompleteReminders: (types: CareTaskReminder['type'][]) => Promise<void>;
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
  onSavePhoto,
  onSaveHarvest,
  onCompleteReminders,
}) => {
  const rosterGroups = useMemo(() => getIrmaRosterGroups(state), [state]);
  const defaultRecorder =
    rosterGroups[1]?.options[0] ?? rosterGroups[0]?.options[0] ?? 'Rifqii Nadhir F. N. (XII F6)';

  const getScheduledNamesForDate = (isoDate: string): string => {
    const parsed = new Date(`${isoDate}T12:00:00`);
    const dayName = Number.isNaN(parsed.getTime())
      ? getIndonesianDayName()
      : getIndonesianDayName(parsed);
    const matched = state.picketSchedule.find((p) => p.day === dayName);
    if (!matched || matched.members.length === 0) return 'Tim Piket IRMA';
    return matched.members
      .map((m) => m.replace(/\s*\([^)]*\)\s*$/, '').trim())
      .join(', ');
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [plantId, setPlantId] = useState(state.plants[0]?.id ?? 'plant-selada');
  const [weekNumber, setWeekNumber] = useState(5);
  const [stage, setStage] = useState<GrowthStage>('Pemeliharaan');
  const [weather, setWeather] = useState<WeatherType>('Cerah');
  const [recorderName, setRecorderName] = useState(defaultRecorder);
  const [customRecorder, setCustomRecorder] = useState('');
  const [petugasText, setPetugasText] = useState(() => getScheduledNamesForDate(todayStr));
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

  // Integrated photo upload -> Galeri & Log IG
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoContentType, setPhotoContentType] = useState<'Foto' | 'Video' | 'Reels'>('Foto');
  const [photoCaption, setPhotoCaption] = useState('');
  const [photoIgUrl, setPhotoIgUrl] = useState('https://instagram.com/irma.sman2ciamis');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Optional integrated harvest & finance entry -> Panen & Kas
  const [includeHarvest, setIncludeHarvest] = useState(false);
  const [harvestQty, setHarvestQty] = useState('12');
  const [harvestWeight, setHarvestWeight] = useState('1500');
  const [harvestQuality, setHarvestQuality] = useState<'Baik' | 'Sedang' | 'Kurang'>('Baik');
  const [harvestUtil, setHarvestUtil] = useState<'Dijual' | 'Dibagikan' | 'Diolah'>('Dijual');
  const [harvestIncome, setHarvestIncome] = useState('50000');

  const [saving, setSaving] = useState(false);

  const targetDestinations = useMemo(() => {
    const list = ['Jurnal Harian', 'Rekap Pertumbuhan'];
    if (siramPagi || siramSore || pupuk) {
      list.push('Jadwal Perawatan');
    }
    if (photoDataUrl) {
      list.push('Galeri & Log IG');
    }
    if (includeHarvest) {
      list.push('Hasil Panen');
      if (harvestUtil === 'Dijual' && (parseInt(harvestIncome, 10) || 0) > 0) {
        list.push('Buku Kas');
      }
    }
    return list;
  }, [siramPagi, siramSore, pupuk, photoDataUrl, includeHarvest, harvestUtil, harvestIncome]);

  if (!open) return null;

  const effectiveRecorder =
    recorderName === '__OTHER__' ? customRecorder.trim() || 'Anggota IRMA' : recorderName;

  const handleStageChange = (nextStage: GrowthStage) => {
    setStage(nextStage);
    if (nextStage === 'Panen') {
      setIncludeHarvest(true);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
      setDocumented(true);
    } catch {
      setPhotoError('Gagal memproses foto. Pilih file gambar lain.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = () => {
    setPhotoDataUrl('');
    setPhotoCaption('');
    setPhotoError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const now = Date.now();
      const dayName = getIndonesianDayName(new Date(`${date}T12:00:00`));
      const isAdvisor = effectiveRecorder.includes('Pembina');
      const selectedPlant = state.plants.find((p) => p.id === plantId);
      const plantLabel = selectedPlant ? selectedPlant.name : 'Tanaman Kebun';

      // 1. Save Photo -> Galeri & Log IG (if uploaded)
      let createdPhotoId: string | undefined;
      if (photoDataUrl) {
        createdPhotoId = `p-${now}`;
        const autoCaption =
          photoCaption.trim() ||
          `Dokumentasi ${plantLabel} (Minggu ke-${Number(weekNumber) || 1}, Tahap ${stage}) — ${condition.trim() || 'Kondisi baik'}.`;
        const photoRecord: PhotoDocRecord = {
          id: createdPhotoId,
          weekNumber: Number(weekNumber) || 1,
          date,
          stage,
          contentType: photoContentType,
          officer: effectiveRecorder,
          caption: autoCaption.slice(0, 480),
          imageUrl: photoDataUrl,
          instagramUrl: photoIgUrl.trim() || 'https://instagram.com/irma.sman2ciamis',
          verifiedByAdvisor: isAdvisor,
        };
        await onSavePhoto(photoRecord);
      }

      // 2. Save Journal + Growth Sample -> Jurnal Harian & Rekap Pertumbuhan
      const entry: DailyJournalEntry = {
        id: `j-${now}`,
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
        documented: Boolean(photoDataUrl) || documented,
        ...(createdPhotoId ? {photoId: createdPhotoId} : {}),
        supervisorInitials: isAdvisor ? 'DS' : '',
        recorderName: effectiveRecorder,
        createdAt: new Date().toISOString(),
      };
      await onSaveJournal(entry);

      // 3. Auto-check matching care reminders -> Jadwal & Tugas Hari Ini
      const completedTypes: CareTaskReminder['type'][] = [];
      if (siramPagi) completedTypes.push('Siram Pagi');
      if (siramSore) completedTypes.push('Siram Sore');
      if (pupuk) completedTypes.push('Pemupukan');
      if (completedTypes.length > 0) {
        await onCompleteReminders(completedTypes);
      }

      // 4. Optional Harvest + Auto Finance -> Panen & Buku Kas
      if (includeHarvest) {
        const harvestRecord: HarvestRecord = {
          id: `h-${now}`,
          date,
          monthKey: date.slice(0, 7),
          cycle: selectedPlant?.cycleNumber ?? 1,
          plantId,
          plantName: plantLabel,
          quantityPlants: parseInt(harvestQty, 10) || 0,
          weightGrams: parseInt(harvestWeight, 10) || 0,
          quality: harvestQuality,
          utilization: harvestUtil,
          officer: effectiveRecorder,
          notes: issueAndAction || condition,
        };
        const autoIncome = harvestUtil === 'Dijual' ? parseInt(harvestIncome, 10) || 0 : 0;
        await onSaveHarvest(harvestRecord, autoIncome);
      }

      setPhotoDataUrl('');
      setPhotoCaption('');
      setPhotoError(null);
      setIncludeHarvest(false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/45 backdrop-blur-[2px]">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-none max-h-[92vh] sm:max-h-full sm:h-full overflow-y-auto border-t sm:border-t-0 sm:border-l border-slate-200 p-5 sm:p-6 flex flex-col justify-between">
        <div>
          <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mb-3 sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Catat Jurnal & Dokumentasi Terpadu
              </h2>
              <p className="text-xs text-slate-500">
                1 kali input otomatis masuk ke Jurnal, Pertumbuhan, Jadwal, Galeri, & Panen/Kas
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
              1. Data Jurnal Harian Piket & Jadwal Perawatan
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Tanggal
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setDate(nextDate);
                    if (nextDate) {
                      setPetugasText(getScheduledNamesForDate(nextDate));
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none min-h-[42px]"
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
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none min-h-[42px]"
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
                  onChange={(e) => handleStageChange(e.target.value as GrowthStage)}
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
              <div className="text-xs font-medium text-slate-700 mb-2">
                Kegiatan yang Dikerjakan (otomatis memperbarui Tugas Pengingat)
              </div>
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

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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

            {/* Section 3: Unified Documentation Upload -> Galeri & Log IG */}
            <div className="pt-2 text-xs font-semibold text-emerald-900 border-b border-slate-100 pb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                3. Unggah Dokumentasi (Masuk Galeri & Log IG)
              </span>
              <span className="text-[11px] font-normal text-slate-500">Opsional</span>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="block cursor-pointer">
                <span className="sr-only">Pilih atau ambil foto kegiatan kebun</span>
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-4 text-center hover:bg-slate-50 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                  {photoDataUrl ? (
                    <img
                      src={photoDataUrl}
                      alt="Pratinjau foto dokumentasi jurnal"
                      className="max-h-44 w-full rounded-lg object-contain"
                    />
                  ) : (
                    <div className="space-y-1.5 text-xs text-slate-600 py-1">
                      <Upload className="w-5 h-5 mx-auto text-emerald-700" aria-hidden="true" />
                      <div className="font-medium text-slate-800">
                        {uploadingPhoto ? 'Mengompresi foto...' : 'Ketuk untuk unggah foto / buka kamera'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Foto otomatis dikompresi (aman offline) & masuk ke Galeri Mingguan
                      </div>
                    </div>
                  )}
                </div>
              </label>

              {photoError && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {photoError}
                </div>
              )}

              {photoDataUrl && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-800 font-medium">
                      Siap masuk ke Galeri & Log IG
                    </span>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Hapus Foto
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block text-xs font-medium text-slate-700">
                      Jenis Konten Galeri
                      <select
                        value={photoContentType}
                        onChange={(e) =>
                          setPhotoContentType(e.target.value as 'Foto' | 'Video' | 'Reels')
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      >
                        <option value="Foto">Foto</option>
                        <option value="Video">Video</option>
                        <option value="Reels">Reels</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-slate-700">
                      Tautan Instagram (opsional)
                      <input
                        type="url"
                        value={photoIgUrl}
                        onChange={(e) => setPhotoIgUrl(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-slate-700">
                    Caption Dokumentasi (opsional)
                    <input
                      type="text"
                      value={photoCaption}
                      onChange={(e) => setPhotoCaption(e.target.value)}
                      placeholder="Kosongkan untuk caption otomatis dari jurnal ini"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Section 4: Optional Harvest & Finance entry */}
            <div className="pt-2 text-xs font-semibold text-emerald-900 border-b border-slate-100 pb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Sprout className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                4. Catat Panen & Pemasukan Kas (Opsional)
              </span>
              <button
                type="button"
                onClick={() => setIncludeHarvest(!includeHarvest)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  includeHarvest
                    ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {includeHarvest ? 'Aktif · Ada Panen' : '+ Tambah Data Panen'}
              </button>
            </div>

            {includeHarvest && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Jumlah Tanaman Dipanen
                    <input
                      type="number"
                      min={1}
                      required={includeHarvest}
                      value={harvestQty}
                      onChange={(e) => setHarvestQty(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Berat Total (gram)
                    <input
                      type="number"
                      min={1}
                      required={includeHarvest}
                      value={harvestWeight}
                      onChange={(e) => setHarvestWeight(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-mono"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Kualitas Panen
                    <select
                      value={harvestQuality}
                      onChange={(e) =>
                        setHarvestQuality(e.target.value as 'Baik' | 'Sedang' | 'Kurang')
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="Baik">Baik</option>
                      <option value="Sedang">Sedang</option>
                      <option value="Kurang">Kurang</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    Pemanfaatan
                    <select
                      value={harvestUtil}
                      onChange={(e) =>
                        setHarvestUtil(e.target.value as 'Dijual' | 'Dibagikan' | 'Diolah')
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="Dijual">Dijual (masuk Kas)</option>
                      <option value="Dibagikan">Dibagikan</option>
                      <option value="Diolah">Diolah</option>
                    </select>
                  </label>
                </div>
                {harvestUtil === 'Dijual' && (
                  <label className="block text-xs font-medium text-emerald-900">
                    Hasil Penjualan Masuk Buku Kas (Rp)
                    <input
                      type="number"
                      min={0}
                      value={harvestIncome}
                      onChange={(e) => setHarvestIncome(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </label>
                )}
              </div>
            )}

            {/* Clear destination summary */}
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-950">
              <span className="font-semibold">Tujuan simpan otomatis: </span>
              {targetDestinations.join(' · ')}
            </div>
          </form>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-end gap-3 sticky bottom-0 bg-white pb-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
          >
            Batal
          </button>
          <button
            type="submit"
            form="quick-journal-form"
            disabled={saving || uploadingPhoto}
            className="rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60 min-h-[44px]"
          >
            {saving ? 'Menyimpan...' : 'Simpan Semua Data'}
          </button>
        </div>
      </div>
    </div>
  );
};
