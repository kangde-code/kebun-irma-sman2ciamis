import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  NotebookPen,
  Sprout,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {getIndonesianDayName} from '../lib/notifications';
import {compressImageFile} from '../lib/offlineDb';
import type {RolePermissions} from '../lib/rbac';
import {StyledSelect} from './ui/StyledSelect';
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
  permissions: RolePermissions;
  editingJournal?: DailyJournalEntry | null;
  onSaveJournal: (entry: DailyJournalEntry) => Promise<void>;
  onUpdateJournal?: (entry: DailyJournalEntry) => Promise<void>;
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

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const CALENDAR_WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const QuickLogDrawer: React.FC<QuickLogDrawerProps> = ({
  open,
  onClose,
  state,
  permissions,
  editingJournal,
  onSaveJournal,
  onUpdateJournal,
  onSavePhoto,
  onSaveHarvest,
  onCompleteReminders,
}) => {
  const getScheduledMembersForDate = useCallback(
    (isoDate: string): string[] => {
      const parsed = new Date(`${isoDate}T12:00:00`);
      const dayName = Number.isNaN(parsed.getTime())
        ? getIndonesianDayName()
        : getIndonesianDayName(parsed);
      const matched = state.picketSchedule.find((p) => p.day === dayName);
      return matched?.members ?? [];
    },
    [state.picketSchedule],
  );

  const getScheduledNamesForDate = useCallback(
    (isoDate: string): string => {
      const members = getScheduledMembersForDate(isoDate);
      if (members.length === 0) return 'Tim Piket IRMA';
      return members
        .map((m) => m.replace(/\s*\([^)]*\)\s*$/, '').trim())
        .join(', ');
    },
    [getScheduledMembersForDate],
  );

  const todayStr = toLocalIsoDate(new Date());
  const [date, setDate] = useState(todayStr);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());
  const [plantId, setPlantId] = useState(state.plants[0]?.id ?? 'plant-selada');
  const [weekNumber, setWeekNumber] = useState(() =>
    Math.max(1, ...state.journals.map((j) => j.weekNumber)),
  );
  const [stage, setStage] = useState<GrowthStage>('Pemeliharaan');
  const [weather, setWeather] = useState<WeatherType>('Cerah');
  const [recorderName, setRecorderName] = useState(
    () => getScheduledMembersForDate(todayStr)[0] ?? '',
  );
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

  const isEditMode = Boolean(editingJournal && !editingJournal.supervisorInitials);

  useEffect(() => {
    if (!open) return;
    if (editingJournal) {
      setDate(editingJournal.date);
      const parsed = new Date(`${editingJournal.date}T12:00:00`);
      if (!Number.isNaN(parsed.getTime())) {
        setCalYear(parsed.getFullYear());
        setCalMonth(parsed.getMonth());
      }
      setPlantId(editingJournal.plantId);
      setWeekNumber(editingJournal.weekNumber);
      setStage(editingJournal.stage);
      setWeather(editingJournal.weather);
      setRecorderName(
        editingJournal.recorderName ||
          getScheduledMembersForDate(editingJournal.date)[0] ||
          '',
      );
      setPetugasText(
        editingJournal.petugas.join(', ') || getScheduledNamesForDate(editingJournal.date),
      );
      setSiramPagi(Boolean(editingJournal.activities?.siramPagi));
      setSiramSore(Boolean(editingJournal.activities?.siramSore));
      setGulma(Boolean(editingJournal.activities?.gulma));
      setPupuk(Boolean(editingJournal.activities?.pupuk));
      setHama(Boolean(editingJournal.activities?.hama));
      setSample1(String(editingJournal.sample1Cm));
      setSample2(String(editingJournal.sample2Cm));
      setSample3(String(editingJournal.sample3Cm));
      setLeafCount(String(editingJournal.leafCount));
      setCondition(editingJournal.condition);
      setIssueAndAction(editingJournal.issueAndAction);
      setDocumented(Boolean(editingJournal.documented));
      setPhotoDataUrl('');
      setPhotoCaption('');
      setPhotoError(null);
      setIncludeHarvest(false);
    } else {
      const nowDate = new Date();
      const freshToday = toLocalIsoDate(nowDate);
      setDate(freshToday);
      setCalYear(nowDate.getFullYear());
      setCalMonth(nowDate.getMonth());
      setPlantId(state.plants[0]?.id ?? 'plant-selada');
      setWeekNumber(Math.max(1, ...state.journals.map((j) => j.weekNumber)));
      setStage('Pemeliharaan');
      setWeather('Cerah');
      setRecorderName(getScheduledMembersForDate(freshToday)[0] ?? '');
      setPetugasText(getScheduledNamesForDate(freshToday));
      setSiramPagi(true);
      setSiramSore(true);
      setGulma(false);
      setPupuk(false);
      setHama(false);
      setSample1('18.5');
      setSample2('17.9');
      setSample3('19.1');
      setLeafCount('16');
      setCondition('Segar, hijau merata');
      setIssueAndAction('Tidak ada hama, media lembap normal');
      setDocumented(true);
      setPhotoDataUrl('');
      setPhotoCaption('');
      setPhotoError(null);
      setIncludeHarvest(false);
    }
  }, [
    open,
    editingJournal,
    getScheduledMembersForDate,
    getScheduledNamesForDate,
    state.journals,
    state.plants,
  ]);

  const targetDestinations = useMemo(() => {
    const list = ['Jurnal Harian', 'Rekap Pertumbuhan'];
    if (isEditMode) {
      return ['Perbaikan Jurnal Kelompok (Sebelum Paraf Pembina)'];
    }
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
  }, [
    isEditMode,
    siramPagi,
    siramSore,
    pupuk,
    photoDataUrl,
    includeHarvest,
    harvestUtil,
    harvestIncome,
  ]);

  const selectedDayName = useMemo(() => {
    const parsed = new Date(`${date}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? getIndonesianDayName() : getIndonesianDayName(parsed);
  }, [date]);

  const scheduledRecorderOptions = useMemo(() => {
    const matched = state.picketSchedule.find((p) => p.day === selectedDayName);
    return matched?.members ?? [];
  }, [state.picketSchedule, selectedDayName]);

  const effectiveRecorder = scheduledRecorderOptions.includes(recorderName)
    ? recorderName
    : (scheduledRecorderOptions[0] ?? '');

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(calYear, calMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    return Array.from({length: totalCells}, (_, i) => {
      const dayNum = i - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        return {key: `pad-${i}`, iso: null as string | null, dayNum: null as number | null};
      }
      const d = new Date(calYear, calMonth, dayNum, 12, 0, 0);
      const iso = toLocalIsoDate(d);
      const dayName = getIndonesianDayName(d);
      const matched = state.picketSchedule.find((p) => p.day === dayName);
      const isWeekend = dayName === 'Sabtu' || dayName === 'Minggu';
      return {
        key: iso,
        iso,
        dayNum,
        dayName,
        isWeekend,
        isToday: iso === todayStr,
        isSelected: iso === date,
        memberCount: isWeekend ? 0 : (matched?.members.length ?? 0),
        hasJournal: state.journals.some((j) => j.date === iso),
      };
    });
  }, [calYear, calMonth, date, todayStr, state.picketSchedule, state.journals]);

  const selectCalendarDate = (nextIso: string) => {
    setDate(nextIso);
    const parsed = new Date(`${nextIso}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      setCalYear(parsed.getFullYear());
      setCalMonth(parsed.getMonth());
    }
    const nextMembers = getScheduledMembersForDate(nextIso);
    setRecorderName(nextMembers[0] ?? '');
    setPetugasText(getScheduledNamesForDate(nextIso));
  };

  const canOpenDrawer = isEditMode
    ? permissions.canEditOwnJournal
    : permissions.canCreateJournal;

  if (!open || !canOpenDrawer) return null;

  const handleStageChange = (nextStage: GrowthStage) => {
    setStage(nextStage);
    if (!isEditMode && nextStage === 'Panen') {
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
      if (isEditMode && editingJournal && onUpdateJournal) {
        const updatedEntry: DailyJournalEntry = {
          ...editingJournal,
          stage,
          weather,
          activities: {siramPagi, siramSore, gulma, pupuk, hama},
          sample1Cm: parseFloat(sample1) || 0,
          sample2Cm: parseFloat(sample2) || 0,
          sample3Cm: parseFloat(sample3) || 0,
          leafCount: parseInt(leafCount, 10) || 0,
          condition,
          issueAndAction,
          documented,
          recorderName: effectiveRecorder,
          supervisorInitials: '',
        };
        await onUpdateJournal(updatedEntry);
        onClose();
        return;
      }

      const now = Date.now();
      const dayName = getIndonesianDayName(new Date(`${date}T12:00:00`));
      const isAdvisor = effectiveRecorder.includes('Pembina');
      const allowAutoParaf = isAdvisor && permissions.canParafJournal;
      const allowAutoVerify = isAdvisor && permissions.canVerifyPhoto;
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
          verifiedByAdvisor: allowAutoVerify,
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
        supervisorInitials: allowAutoParaf ? 'DS' : '',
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
      if (includeHarvest && permissions.canCreateHarvest) {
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
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200/80 shrink-0">
                <NotebookPen className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {isEditMode
                    ? 'Perbaiki Jurnal Kelompok'
                    : 'Catat Jurnal & Dokumentasi Terpadu'}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEditMode
                    ? 'Perbaikan hanya diizinkan sebelum jurnal diverifikasi / diberi Paraf Pembina'
                    : '1 kali input otomatis masuk ke Jurnal, Pertumbuhan, Jadwal, Galeri, & Panen/Kas'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              aria-label="Tutup formulir jurnal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isEditMode && editingJournal && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-950 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                Mode perbaikan jurnal kelompok <strong>{editingJournal.groupId || 'Piket Anda'}</strong> · Tanggal {editingJournal.date} (belum diparaf Pembina).
              </span>
            </div>
          )}

          <form id="quick-journal-form" onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="text-xs font-semibold text-emerald-900 border-b border-slate-100 pb-1.5">
              1. Data Jurnal Harian Piket & Jadwal Perawatan
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Tanggal (Menentukan Jadwal Piket)
                <input
                  type="date"
                  required
                  disabled={isEditMode}
                  value={date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    if (nextDate) {
                      selectCalendarDate(nextDate);
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none min-h-[42px] disabled:bg-slate-100 disabled:text-slate-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Minggu ke-
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  disabled={isEditMode}
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono focus:border-emerald-700 focus:outline-none min-h-[42px] disabled:bg-slate-100 disabled:text-slate-500"
                />
              </label>
            </div>

            {!isEditMode && (
              <div className="rounded-xl border border-emerald-200/80 bg-[#F7FAF7] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-950">
                    <CalendarDays className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>
                      Kalender Piket · {MONTH_NAMES_ID[calMonth]} {calYear}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (calMonth === 0) {
                          setCalYear((y) => y - 1);
                          setCalMonth(11);
                        } else {
                          setCalMonth((m) => m - 1);
                        }
                      }}
                      aria-label="Bulan kalender sebelumnya"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white w-7 h-7 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectCalendarDate(todayStr)}
                      className="rounded-lg border border-emerald-200 bg-white px-2 h-7 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                    >
                      Hari Ini
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (calMonth === 11) {
                          setCalYear((y) => y + 1);
                          setCalMonth(0);
                        } else {
                          setCalMonth((m) => m + 1);
                        }
                      }}
                      aria-label="Bulan kalender berikutnya"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white w-7 h-7 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {CALENDAR_WEEKDAYS.map((wd) => (
                    <div key={wd} className="text-[10px] font-semibold text-slate-500 py-0.5">
                      {wd}
                    </div>
                  ))}
                  {calendarCells.map((cell) => {
                    if (!cell.iso || !cell.dayNum) {
                      return <div key={cell.key} className="h-9" />;
                    }
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => selectCalendarDate(cell.iso!)}
                        aria-pressed={cell.isSelected}
                        aria-label={`Pilih tanggal ${cell.dayNum} ${MONTH_NAMES_ID[calMonth]} (${cell.dayName})`}
                        className={`h-9 rounded-lg border text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-all cursor-pointer ${
                          cell.isSelected
                            ? 'border-emerald-800 bg-emerald-800 text-white font-semibold shadow-sm'
                            : cell.isToday
                              ? 'border-emerald-600 bg-emerald-100/70 text-emerald-950 font-semibold hover:bg-emerald-100'
                              : cell.isWeekend
                                ? 'border-slate-100 bg-white/60 text-slate-400 hover:border-slate-300'
                                : 'border-slate-200/80 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/60'
                        }`}
                      >
                        <span className="leading-none">{cell.dayNum}</span>
                        {!cell.isWeekend && (cell.memberCount ?? 0) > 0 && (
                          <span
                            className={`mt-0.5 text-[9px] leading-none font-sans ${
                              cell.isSelected ? 'text-emerald-100' : 'text-emerald-700'
                            }`}
                          >
                            {cell.memberCount} ptg
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-lg border border-emerald-200/70 bg-white px-3 py-2 text-[11px] text-slate-700 flex flex-wrap items-center justify-between gap-1.5">
                  <span>
                    Petugas piket hari <strong className="text-emerald-950">{selectedDayName}</strong> ({date}):
                  </span>
                  <span className="font-mono font-semibold text-emerald-800">
                    {scheduledRecorderOptions.length} petugas terjadwal
                  </span>
                </div>
              </div>
            )}

            <label className="block text-xs font-medium text-slate-700">
              Nama Pencatat (Khusus Petugas Piket Hari {selectedDayName})
              <StyledSelect
                required
                tone="emerald"
                wrapperClassName="mt-1"
                leadingIcon={<UserCheck className="w-4 h-4" />}
                value={effectiveRecorder}
                onChange={(e) => setRecorderName(e.target.value)}
              >
                {scheduledRecorderOptions.length === 0 ? (
                  <option value="">Tidak ada petugas piket terjadwal</option>
                ) : (
                  scheduledRecorderOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))
                )}
              </StyledSelect>
              <span className="mt-1 block text-[11px] font-normal text-slate-500">
                Dropdown disaring otomatis sesuai tanggal kalender ({selectedDayName}) — hanya menampilkan petugas piket hari tersebut.
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Tanaman / Bedengan
                <StyledSelect
                  disabled={isEditMode}
                  wrapperClassName="mt-1"
                  value={plantId}
                  onChange={(e) => setPlantId(e.target.value)}
                >
                  {state.plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.plotName})
                    </option>
                  ))}
                </StyledSelect>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Tahap Budidaya
                <StyledSelect
                  wrapperClassName="mt-1"
                  value={stage}
                  onChange={(e) => handleStageChange(e.target.value as GrowthStage)}
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </StyledSelect>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700">
                Cuaca Hari Ini
                <StyledSelect
                  wrapperClassName="mt-1"
                  value={weather}
                  onChange={(e) => setWeather(e.target.value as WeatherType)}
                >
                  <option value="Cerah">Cerah</option>
                  <option value="Berawan">Berawan</option>
                  <option value="Hujan">Hujan</option>
                </StyledSelect>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Petugas Piket (pisahkan koma)
                <input
                  type="text"
                  required
                  disabled={isEditMode}
                  value={petugasText}
                  onChange={(e) => setPetugasText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-700 focus:outline-none min-h-[42px] disabled:bg-slate-100 disabled:text-slate-500"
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

            {!isEditMode && (
              <>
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
                          <StyledSelect
                            compact
                            wrapperClassName="mt-1"
                            value={photoContentType}
                            onChange={(e) =>
                              setPhotoContentType(e.target.value as 'Foto' | 'Video' | 'Reels')
                            }
                          >
                            <option value="Foto">Foto</option>
                            <option value="Video">Video</option>
                            <option value="Reels">Reels</option>
                          </StyledSelect>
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
                {permissions.canCreateHarvest && (
                  <>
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
                            <StyledSelect
                              compact
                              wrapperClassName="mt-1"
                              value={harvestQuality}
                              onChange={(e) =>
                                setHarvestQuality(e.target.value as 'Baik' | 'Sedang' | 'Kurang')
                              }
                            >
                              <option value="Baik">Baik</option>
                              <option value="Sedang">Sedang</option>
                              <option value="Kurang">Kurang</option>
                            </StyledSelect>
                          </label>
                          <label className="block text-xs font-medium text-slate-700">
                            Pemanfaatan
                            <StyledSelect
                              compact
                              wrapperClassName="mt-1"
                              value={harvestUtil}
                              onChange={(e) =>
                                setHarvestUtil(e.target.value as 'Dijual' | 'Dibagikan' | 'Diolah')
                              }
                            >
                              <option value="Dijual">Dijual (masuk Kas)</option>
                              <option value="Dibagikan">Dibagikan</option>
                              <option value="Diolah">Diolah</option>
                            </StyledSelect>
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
                  </>
                )}
              </>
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
            {saving
              ? 'Menyimpan...'
              : isEditMode
                ? 'Simpan Perbaikan Jurnal'
                : 'Simpan Semua Data'}
          </button>
        </div>
      </div>
    </div>
  );
};
