import React, {useMemo, useState} from 'react';
import {
  BellRing,
  Calendar as CalendarIcon,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Droplets,
  Smartphone,
  Sprout,
  Users,
} from 'lucide-react';
import {
  downloadPicketAlarmIcs,
  getIndonesianDayName,
  requestNotificationPermission,
  sendGardenNotification,
} from '../lib/notifications';
import type {RolePermissions} from '../lib/rbac';
import type {GardenState, NotificationSettings, PicketDay} from '../types/garden';
import {StyledSelect} from './ui/StyledSelect';

interface ScheduleSectionProps {
  state: GardenState;
  permissions: RolePermissions;
  onToggleReminder: (id: string) => Promise<void>;
  onUpdateNotifSettings: (settings: NotificationSettings) => Promise<void>;
  mobileNotifEnabled?: boolean;
  mobileNotifPermission?: NotificationPermission;
  onToggleMobileNotif?: () => Promise<{enabled: boolean; message: string}>;
  onSendTestMobileNotif?: () => Promise<boolean>;
}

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

const WEEKDAY_HEADERS: {short: string; full: PicketDay}[] = [
  {short: 'Sen', full: 'Senin'},
  {short: 'Sel', full: 'Selasa'},
  {short: 'Rab', full: 'Rabu'},
  {short: 'Kam', full: 'Kamis'},
  {short: 'Jum', full: 'Jumat'},
  {short: 'Sab', full: 'Sabtu'},
  {short: 'Min', full: 'Minggu'},
];

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function splitNameAndClass(memberLabel: string): {name: string; className: string} {
  const match = memberLabel.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (match) {
    return {name: match[1].trim(), className: match[2].trim()};
  }
  return {name: memberLabel.trim(), className: ''};
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  state,
  permissions,
  onToggleReminder,
  onUpdateNotifSettings,
  mobileNotifEnabled = false,
  onToggleMobileNotif,
  onSendTestMobileNotif,
}) => {
  const todayDate = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => toLocalIsoDate(todayDate), [todayDate]);

  const [viewYear, setViewYear] = useState<number>(todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(todayDate.getMonth());
  const [selectedIso, setSelectedIso] = useState<string>(todayIso);
  const [copiedDayText, setCopiedDayText] = useState(false);

  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [settings, setSettings] = useState<NotificationSettings>(state.notificationSettings);

  const picketByDay = useMemo(() => {
    return new Map(state.picketSchedule.map((item) => [item.day, item]));
  }, [state.picketSchedule]);

  const journalsByDate = useMemo(() => {
    const map = new Map<string, number>();
    state.journals.forEach((j) => {
      map.set(j.date, (map.get(j.date) ?? 0) + 1);
    });
    return map;
  }, [state.journals]);

  const harvestsByDate = useMemo(() => {
    const map = new Map<string, number>();
    state.harvests.forEach((h) => {
      map.set(h.date, (map.get(h.date) ?? 0) + 1);
    });
    return map;
  }, [state.harvests]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    // Convert JS getDay() (0=Sun..6=Sat) to Monday-first index (0=Mon..6=Sun)
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: Array<{
      key: string;
      iso: string | null;
      dayNum: number | null;
      dayName: PicketDay | null;
      isWeekend: boolean;
      isToday: boolean;
      isSelected: boolean;
      memberCount: number;
      isFertilizing: boolean;
      journalCount: number;
      harvestCount: number;
    }> = [];

    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        cells.push({
          key: `empty-${i}`,
          iso: null,
          dayNum: null,
          dayName: null,
          isWeekend: false,
          isToday: false,
          isSelected: false,
          memberCount: 0,
          isFertilizing: false,
          journalCount: 0,
          harvestCount: 0,
        });
        continue;
      }

      const cellDate = new Date(viewYear, viewMonth, dayNum, 12, 0, 0);
      const iso = toLocalIsoDate(cellDate);
      const dayName = getIndonesianDayName(cellDate);
      const schedule = picketByDay.get(dayName);
      const isWeekend = dayName === 'Sabtu' || dayName === 'Minggu';

      cells.push({
        key: iso,
        iso,
        dayNum,
        dayName,
        isWeekend,
        isToday: iso === todayIso,
        isSelected: iso === selectedIso,
        memberCount: isWeekend ? 0 : (schedule?.members.length ?? 0),
        isFertilizing: Boolean(schedule?.fertilizingDay),
        journalCount: journalsByDate.get(iso) ?? 0,
        harvestCount: harvestsByDate.get(iso) ?? 0,
      });
    }

    return cells;
  }, [viewYear, viewMonth, selectedIso, todayIso, picketByDay, journalsByDate, harvestsByDate]);

  const selectedDateObj = useMemo(() => {
    const parsed = new Date(`${selectedIso}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? todayDate : parsed;
  }, [selectedIso, todayDate]);

  const selectedDayName = useMemo(
    () => getIndonesianDayName(selectedDateObj),
    [selectedDateObj],
  );
  const selectedPicket = picketByDay.get(selectedDayName);
  const selectedIsWeekend = selectedDayName === 'Sabtu' || selectedDayName === 'Minggu';
  const selectedFormattedDate = `${selectedDayName}, ${selectedDateObj.getDate()} ${
    MONTH_NAMES_ID[selectedDateObj.getMonth()]
  } ${selectedDateObj.getFullYear()}`;

  const selectedDayJournals = useMemo(
    () => state.journals.filter((j) => j.date === selectedIso),
    [state.journals, selectedIso],
  );
  const selectedDayHarvests = useMemo(
    () => state.harvests.filter((h) => h.date === selectedIso),
    [state.harvests, selectedIso],
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    setSelectedIso(todayIso);
  };

  const handleCopyDaySchedule = async () => {
    const officers = selectedPicket?.members ?? ['Petugas sukarela'];
    const lines = [
      `🌱 *JADWAL MENYIRAM TANAMAN IRMA NURUL IHSAN*`,
      `📅 *${selectedFormattedDate}*`,
      ``,
      ...officers.map((m, idx) => {
        const parsed = splitNameAndClass(m);
        return parsed.className
          ? `${idx + 1}. ${parsed.name} — ${parsed.className}`
          : `${idx + 1}. ${parsed.name}`;
      }),
      ``,
      `💧 Menyiram pagi dan sore (waktu menyesuaikan).`,
      selectedPicket?.fertilizingDay
        ? `🌿 Agenda tambahan: ${selectedPicket.fertilizingNote}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    await navigator.clipboard.writeText(lines);
    setCopiedDayText(true);
    setTimeout(() => setCopiedDayText(false), 2500);
  };

  const handleEnablePush = async () => {
    if (onToggleMobileNotif) {
      const res = await onToggleMobileNotif();
      if (res.enabled && permissions.canEditScheduleSettings && !settings.pushEnabled) {
        const updated = {...settings, pushEnabled: true};
        setSettings(updated);
        await onUpdateNotifSettings(updated);
      }
      setNotifFeedback(res.message);
      setTimeout(() => setNotifFeedback(null), 5500);
      return;
    }

    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      if (permissions.canEditScheduleSettings) {
        const updated = {...settings, pushEnabled: true};
        setSettings(updated);
        await onUpdateNotifSettings(updated);
      }
      await sendGardenNotification(
        'Pengingat Kebun IRMA Aktif',
        'Notifikasi harian penyiraman, jadwal pemupukan, dan pembaruan kesehatan tanaman mingguan aktif.',
      );
      setNotifFeedback('Notifikasi pengingat perangkat aktif dan uji pengingat telah dikirim.');
    } else {
      setNotifFeedback(
        'Izin notifikasi ditolak browser. Unduh Alarm Kalender (.ics) agar HP tetap berbunyi sesuai jadwal.',
      );
    }
    setTimeout(() => setNotifFeedback(null), 5500);
  };

  const handleTestWeeklyHealthPush = async () => {
    const latest = [...state.journals].sort((a, b) => b.date.localeCompare(a.date))[0];
    const avg = latest
      ? ((latest.sample1Cm + latest.sample2Cm + latest.sample3Cm) / 3).toFixed(1)
      : '0';
    const body = latest
      ? `Pembaruan Mingguan (${latest.date}): Rata-rata tinggi ${avg} cm, ${latest.leafCount} daun. Kondisi: ${latest.condition}.`
      : 'Belum ada data pertumbuhan minggu ini.';

    const sent = onSendTestMobileNotif
      ? await onSendTestMobileNotif()
      : await sendGardenNotification('Laporan Kesehatan Tanaman IRMA', body, 'weekly-health');
    if (permissions.canEditScheduleSettings) {
      const updated = {...settings, lastHealthPushSentAt: new Date().toISOString()};
      setSettings(updated);
      await onUpdateNotifSettings(updated);
    }
    setNotifFeedback(
      sent
        ? `Uji notifikasi berhasil dikirim ke perangkat: "${body}"`
        : 'Pengingat tercatat di aplikasi. Pastikan izin notifikasi APK/browser aktif atau unduh Alarm Kalender (.ics).',
    );
    setTimeout(() => setNotifFeedback(null), 6000);
  };

  const handleDownloadIcs = () => {
    downloadPicketAlarmIcs(state);
    setNotifFeedback(
      'File jadwal alarm (.ics) berhasil diunduh. Buka file tersebut di HP/Android untuk mengaktifkan alarm kalender otomatis.',
    );
    setTimeout(() => setNotifFeedback(null), 5500);
  };

  const handleSaveScheduleConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateNotifSettings(settings);
    setNotifFeedback('Jadwal pengingat penyiraman & pemupukan disimpan.');
    setTimeout(() => setNotifFeedback(null), 4000);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
          Jadwal Menyiram & Kalender Piket Kebun
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Klik tanggal pada kalender untuk melihat daftar petugas piket yang bertugas hari tersebut, beserta tugas penyiraman pagi &amp; sore
        </p>
      </div>

      {/* SECTION 1: Kalender Interaktif & Detail Petugas Tanggal Dipilih */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Monthly Calendar */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  {MONTH_NAMES_ID[viewMonth]} {viewYear}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih tanggal untuk menampilkan petugas piket menyiram tanaman
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Bulan sebelumnya"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white w-9 h-9 text-slate-700 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 h-9 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Bulan berikutnya"
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white w-9 h-9 text-slate-700 hover:bg-slate-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
              {WEEKDAY_HEADERS.map((w) => (
                <div
                  key={w.short}
                  className={`py-1.5 text-[11px] font-semibold uppercase tracking-wide ${
                    w.full === 'Sabtu' || w.full === 'Minggu'
                      ? 'text-slate-400'
                      : 'text-slate-600'
                  }`}
                >
                  {w.short}
                </div>
              ))}
            </div>

            {/* Calendar Day Grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarCells.map((cell) => {
                if (!cell.iso || !cell.dayNum) {
                  return <div key={cell.key} className="min-h-[54px] sm:min-h-[62px]" />;
                }

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedIso(cell.iso!)}
                    aria-pressed={cell.isSelected}
                    aria-label={`${cell.dayName} ${cell.dayNum} ${MONTH_NAMES_ID[viewMonth]} ${viewYear}${
                      cell.memberCount > 0 ? `, ${cell.memberCount} petugas piket` : ', piket sukarela'
                    }`}
                    className={`relative rounded-xl border p-1.5 sm:p-2 min-h-[54px] sm:min-h-[62px] flex flex-col items-start justify-between text-left transition-all ${
                      cell.isSelected
                        ? 'border-emerald-800 bg-emerald-800 text-white shadow-sm'
                        : cell.isToday
                          ? 'border-emerald-600 bg-emerald-50/80 text-slate-900 hover:bg-emerald-100/70'
                          : cell.isWeekend
                            ? 'border-slate-100 bg-slate-50/70 text-slate-500 hover:border-slate-300'
                            : 'border-slate-200/80 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/40'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between gap-1">
                      <span className="text-xs sm:text-sm font-mono font-semibold tabular-nums">
                        {cell.dayNum}
                      </span>
                      <span className="flex items-center gap-0.5">
                        {cell.isFertilizing && (
                          <span
                            title="Jadwal Pemupukan"
                            className={`w-1.5 h-1.5 rounded-full ${
                              cell.isSelected ? 'bg-amber-300' : 'bg-emerald-600'
                            }`}
                          />
                        )}
                        {(cell.journalCount > 0 || cell.harvestCount > 0) && (
                          <span
                            title="Ada catatan jurnal / panen"
                            className={`w-1.5 h-1.5 rounded-full ${
                              cell.isSelected ? 'bg-white' : 'bg-sky-600'
                            }`}
                          />
                        )}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] leading-tight truncate w-full ${
                        cell.isSelected
                          ? 'text-emerald-100 font-medium'
                          : cell.isWeekend
                            ? 'text-slate-400'
                            : 'text-emerald-800 font-medium'
                      }`}
                    >
                      {cell.isWeekend ? 'Sukarela' : `${cell.memberCount} ptg`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                Jadwal pemupukan (Senin &amp; Kamis)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-sky-600" />
                Terdapat catatan jurnal / panen
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border border-emerald-600 bg-emerald-50 inline-block" />
                Hari ini
              </span>
            </div>
          </div>

          {/* Selected Date Roster Panel */}
          <div className="lg:col-span-5 rounded-2xl border border-emerald-200/80 bg-[#F7FAF7] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-200/60 pb-3">
              <div>
                <div className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  Petugas Piket Tanggal Dipilih
                  {selectedIso === todayIso && (
                    <span className="ml-1 rounded bg-emerald-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Hari Ini
                    </span>
                  )}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                  {selectedFormattedDate}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyDaySchedule()}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50 shrink-0"
              >
                {copiedDayText ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Salin WA
                  </>
                )}
              </button>
            </div>

            {/* Duty Officers List */}
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                {selectedIsWeekend
                  ? 'Petugas Akhir Pekan:'
                  : `Daftar Petugas (${selectedPicket?.members.length ?? 0} anggota):`}
              </div>
              <ul className="space-y-2">
                {(selectedPicket?.members ?? ['Petugas sukarela yang ditunjuk Ketua Umum']).map(
                  (member, idx) => {
                    const {name, className} = splitNameAndClass(member);
                    return (
                      <li
                        key={member}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-mono font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-medium text-slate-900 truncate">
                            {name}
                          </span>
                        </div>
                        {className && (
                          <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-md px-2 py-0.5 shrink-0">
                            {className}
                          </span>
                        )}
                      </li>
                    );
                  },
                )}
              </ul>
            </div>

            {/* Watering & Care Instructions */}
            <div className="rounded-xl border border-emerald-200/80 bg-white p-3.5 space-y-2 text-xs">
              <div className="flex items-start gap-2 text-slate-800">
                <Droplets className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold text-slate-900">
                    Menyiram Tanaman Pagi &amp; Sore
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    Setiap petugas menyiram tanaman pagi dan sore, untuk waktunya bisa menyesuaikan.
                  </div>
                </div>
              </div>
              {selectedPicket?.fertilizingNote && (
                <div className="flex items-start gap-2 pt-2 border-t border-slate-100 text-slate-700">
                  <Sprout className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-semibold text-emerald-900">Agenda Hari {selectedDayName}: </span>
                    {selectedPicket.fertilizingNote}
                  </div>
                </div>
              )}
            </div>

            {/* Recorded Journals / Harvests on this Clicked Date */}
            {(selectedDayJournals.length > 0 || selectedDayHarvests.length > 0) && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 space-y-1.5 text-xs">
                <div className="font-semibold text-sky-950">
                  Aktivitas Kebun Tercatat pada {selectedIso}:
                </div>
                {selectedDayJournals.map((j) => (
                  <div key={j.id} className="text-sky-900">
                    • Jurnal {j.stage} ({j.weather}) — {j.issueAndAction || j.condition}
                  </div>
                ))}
                {selectedDayHarvests.map((h) => (
                  <div key={h.id} className="text-sky-900">
                    • Panen {h.plantName}: {h.weightGrams}g ({h.quantityPlants} tanaman)
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2: Rekap Lengkap Jadwal Menyiram Tanaman (Senin – Minggu) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Rekap Daftar Piket Lengkap (Senin – Minggu)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ekstrakurikuler IRMA Nurul Ihsan SMAN 2 Ciamis · Setiap petugas menyiram pagi dan sore (waktu menyesuaikan)
            </p>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="mt-4 md:hidden divide-y divide-slate-100">
          {state.picketSchedule.map((row) => (
            <div key={row.day} className="py-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{row.day}</span>
                <span className="text-xs font-medium text-emerald-800">
                  {row.wateringMorning} &amp; {row.wateringEvening}
                </span>
              </div>
              <ul className="space-y-1 text-xs text-slate-700">
                {row.members.map((m) => {
                  const {name, className} = splitNameAndClass(m);
                  return (
                    <li key={m} className="flex items-center justify-between gap-2">
                      <span>{name}</span>
                      {className && (
                        <span className="font-mono text-slate-500 shrink-0">{className}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {row.fertilizingNote && (
                <div className="text-xs text-slate-500">
                  {row.fertilizingDay ? (
                    <span className="font-medium text-emerald-800">{row.fertilizingNote}</span>
                  ) : (
                    row.fertilizingNote
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="mt-4 hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Hari</th>
                <th className="py-2.5 pr-4 font-semibold">Petugas Piket &amp; Kelas</th>
                <th className="py-2.5 pr-4 font-semibold">Waktu Siram</th>
                <th className="py-2.5 font-semibold">Agenda &amp; Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.picketSchedule.map((row) => (
                <tr key={row.day} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap align-top">
                    {row.day}
                  </td>
                  <td className="py-3 pr-4 text-slate-700 align-top">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-1">
                      {row.members.map((m) => {
                        const {name, className} = splitNameAndClass(m);
                        return (
                          <div key={m} className="text-xs sm:text-sm">
                            <span className="font-medium text-slate-800">{name}</span>
                            {className && (
                              <span className="text-slate-500 font-mono text-xs"> — {className}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs font-medium text-emerald-900 whitespace-nowrap align-top">
                    {row.wateringMorning} &amp; {row.wateringEvening}
                  </td>
                  <td className="py-3 text-xs align-top">
                    {row.fertilizingDay ? (
                      <span className="font-medium text-emerald-800">
                        Jadwal Pemupukan · {row.fertilizingNote}
                      </span>
                    ) : row.fertilizingNote ? (
                      <span className="text-slate-600">{row.fertilizingNote}</span>
                    ) : (
                      <span className="text-slate-400">Siram &amp; kontrol hama rutin</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 3: Notifikasi & Pengingat */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <BellRing className="w-5 h-5 text-emerald-700" aria-hidden="true" />
              Notifikasi Pengingat Harian, Pemupukan &amp; Kesehatan Mingguan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pengingat otomatis untuk jadwal siram pagi/sore, pemupukan berkala, dan push update kesehatan tanaman
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEnablePush}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap min-h-[38px] cursor-pointer transition-colors ${
                mobileNotifEnabled
                  ? 'border border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                  : 'bg-emerald-800 text-white hover:bg-emerald-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              {mobileNotifEnabled ? 'Pengingat APK / HP Aktif' : 'Aktifkan Pengingat APK / HP'}
            </button>
            <button
              type="button"
              onClick={handleTestWeeklyHealthPush}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[38px] cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Uji Notifikasi
            </button>
            <button
              type="button"
              onClick={handleDownloadIcs}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 whitespace-nowrap min-h-[38px] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              Alarm Kalender (.ics)
            </button>
          </div>
        </div>

        {notifFeedback && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            {notifFeedback}
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 divide-y divide-slate-100">
            {state.careReminders.map((rem) => {
              const taskInfo = (
                <>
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
                </>
              );

              return (
                <div key={rem.id} className="py-3 flex items-center justify-between gap-4">
                  {permissions.canToggleReminder ? (
                    <button
                      type="button"
                      onClick={() => onToggleReminder(rem.id)}
                      className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px]"
                    >
                      {taskInfo}
                    </button>
                  ) : (
                    <div className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px]">
                      {taskInfo}
                    </div>
                  )}
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      rem.completedToday ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {rem.completedToday ? 'Selesai' : 'Menunggu'}
                  </span>
                </div>
              );
            })}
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
                  disabled={!permissions.canEditScheduleSettings}
                  value={settings.morningWateringTime}
                  onChange={(e) => setSettings({...settings, morningWateringTime: e.target.value})}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono min-h-[40px] disabled:bg-slate-50 disabled:text-slate-500"
                />
              </label>
              <label className="text-xs text-slate-600">
                Siram Sore
                <input
                  type="time"
                  disabled={!permissions.canEditScheduleSettings}
                  value={settings.eveningWateringTime}
                  onChange={(e) => setSettings({...settings, eveningWateringTime: e.target.value})}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono min-h-[40px] disabled:bg-slate-50 disabled:text-slate-500"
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
                  disabled={!permissions.canEditScheduleSettings}
                  value={settings.fertilizerIntervalDays}
                  onChange={(e) =>
                    setSettings({...settings, fertilizerIntervalDays: Number(e.target.value) || 7})
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono min-h-[40px] disabled:bg-slate-50 disabled:text-slate-500"
                />
              </label>
              <label className="text-xs text-slate-600">
                Hari Push Kesehatan
                <StyledSelect
                  compact
                  wrapperClassName="mt-1"
                  disabled={!permissions.canEditScheduleSettings}
                  value={settings.weeklyHealthPushDay}
                  onChange={(e) =>
                    setSettings({...settings, weeklyHealthPushDay: e.target.value as PicketDay})
                  }
                >
                  {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </StyledSelect>
              </label>
            </div>
            {permissions.canEditScheduleSettings ? (
              <button
                type="submit"
                className="w-full rounded-xl border border-emerald-700 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors min-h-[40px]"
              >
                Simpan Pengaturan Notifikasi
              </button>
            ) : (
              <p className="text-[11px] text-slate-500 pt-1">
                Pengaturan aturan jadwal pengingat dikelola oleh Pembina atau Admin.
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
};
