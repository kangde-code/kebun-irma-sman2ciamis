import React, {useState} from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Circle,
  Users,
} from 'lucide-react';
import {requestNotificationPermission, sendGardenNotification} from '../lib/notifications';
import type {GardenState, NotificationSettings, PicketDay} from '../types/garden';

interface ScheduleSectionProps {
  state: GardenState;
  onToggleReminder: (id: string) => Promise<void>;
  onUpdateNotifSettings: (settings: NotificationSettings) => Promise<void>;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  state,
  onToggleReminder,
  onUpdateNotifSettings,
}) => {
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [settings, setSettings] = useState<NotificationSettings>(state.notificationSettings);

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

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
          Jadwal Piket & Pengingat Perawatan Kebun
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Pembagian regu piket harian anggota IRMA beserta pengaturan pengingat penyiraman, pemupukan, dan kontrol kesehatan tanaman
        </p>
      </div>

      {/* Jadwal Piket */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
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

        {/* Mobile Card View */}
        <div className="mt-4 md:hidden divide-y divide-slate-100">
          {state.picketSchedule.map((row) => (
            <div key={row.day} className="py-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{row.day}</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {row.wateringMorning} & {row.wateringEvening} WIB
                </span>
              </div>
              <div className="text-xs text-slate-700 leading-relaxed">{row.members.join(', ')}</div>
              <div className="text-xs">
                {row.fertilizingDay ? (
                  <span className="font-medium text-emerald-800">
                    Jadwal Pemupukan · {row.fertilizingNote}
                  </span>
                ) : row.fertilizingNote ? (
                  <span className="text-slate-600">{row.fertilizingNote}</span>
                ) : (
                  <span className="text-slate-400">Siram & kontrol hama rutin</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="mt-4 hidden md:block overflow-x-auto">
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

      {/* Notifikasi & Pengingat */}
      <section className="rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-5 sm:p-6">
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
              className="rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 whitespace-nowrap min-h-[38px]"
            >
              Aktifkan Push Browser
            </button>
            <button
              type="button"
              onClick={handleTestWeeklyHealthPush}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[38px]"
            >
              Kirim Push Kesehatan Mingguan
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
            {state.careReminders.map((rem) => (
              <div key={rem.id} className="py-3 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onToggleReminder(rem.id)}
                  className="flex items-start gap-3 text-left flex-1 min-w-0 min-h-[44px]"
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
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono min-h-[40px]"
                />
              </label>
              <label className="text-xs text-slate-600">
                Siram Sore
                <input
                  type="time"
                  value={settings.eveningWateringTime}
                  onChange={(e) => setSettings({...settings, eveningWateringTime: e.target.value})}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono min-h-[40px]"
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
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono min-h-[40px]"
                />
              </label>
              <label className="text-xs text-slate-600">
                Hari Push Kesehatan
                <select
                  value={settings.weeklyHealthPushDay}
                  onChange={(e) =>
                    setSettings({...settings, weeklyHealthPushDay: e.target.value as PicketDay})
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white min-h-[40px]"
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
              className="w-full rounded-xl border border-emerald-700 bg-emerald-50 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors min-h-[40px]"
            >
              Simpan Pengaturan Notifikasi
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
