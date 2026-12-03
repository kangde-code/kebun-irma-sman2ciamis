import type {GardenState, PicketDay} from '../types/garden';

interface AndroidNotificationBridge {
  showNotification?: (title: string, body: string, tag: string) => void;
}

interface ReactNativeWebViewBridge {
  postMessage?: (message: string) => void;
}

interface BridgeWindow extends Window {
  AndroidNotificationBridge?: AndroidNotificationBridge;
  ReactNativeWebView?: ReactNativeWebViewBridge;
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermissionSafe(): NotificationPermission {
  if (!isNotificationSupported()) return 'denied';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) {
    return 'denied';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

function dispatchNativeApkBridge(title: string, body: string, tag: string): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as BridgeWindow;
  let sent = false;
  try {
    if (w.AndroidNotificationBridge?.showNotification) {
      w.AndroidNotificationBridge.showNotification(title, body, tag);
      sent = true;
    }
  } catch {
    // ignore bridge invocation error
  }
  try {
    if (w.ReactNativeWebView?.postMessage) {
      w.ReactNativeWebView.postMessage(
        JSON.stringify({
          type: 'KEMAS_NOTIFICATION',
          title,
          body,
          tag,
        }),
      );
      sent = true;
    }
  } catch {
    // ignore webview postMessage error
  }
  return sent;
}

export async function sendGardenNotification(
  title: string,
  body: string,
  tag = 'kebun-irma',
): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }

  const sentViaApkBridge = dispatchNativeApkBridge(title, body, tag);

  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return sentViaApkBridge;
  }

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return true;
  } catch {
    return sentViaApkBridge;
  }
}

export function getIndonesianDayName(date = new Date()): PicketDay {
  const days: PicketDay[] = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[date.getDay()];
}

function toLocalIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseMinutesHHMM(hhmm: string, fallbackMinutes: number): number {
  const match = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallbackMinutes;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return fallbackMinutes;
  }
  return h * 60 + m;
}

function wasTriggeredToday(todayIso: string, key: string): boolean {
  try {
    return window.localStorage.getItem(`kemas_notif_${todayIso}_${key}`) === '1';
  } catch {
    return false;
  }
}

function markTriggeredToday(todayIso: string, key: string): void {
  try {
    window.localStorage.setItem(`kemas_notif_${todayIso}_${key}`, '1');
  } catch {
    // ignore storage quota errors
  }
}

export async function checkAndTriggerDueNotifications(
  state: GardenState,
  enabled: boolean,
): Promise<number> {
  if (!enabled || typeof window === 'undefined') return 0;

  const now = new Date();
  const todayIso = toLocalIsoDate(now);
  const todayDay = getIndonesianDayName(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const morningMin = parseMinutesHHMM(state.notificationSettings.morningWateringTime, 6 * 60 + 30);
  const eveningMin = parseMinutesHHMM(state.notificationSettings.eveningWateringTime, 16 * 60);

  const todayPicket = state.picketSchedule.find((p) => p.day === todayDay);
  const picketList =
    todayPicket && todayPicket.members.length > 0
      ? todayPicket.members.map((m) => m.replace(/\s*\([^)]*\)\s*$/, '').trim()).join(', ')
      : 'Petugas Sukarela';

  let sentCount = 0;

  const pendingMorning = state.careReminders.find(
    (r) => r.type === 'Siram Pagi' && !r.completedToday,
  );
  if (
    pendingMorning &&
    nowMinutes >= morningMin &&
    nowMinutes <= morningMin + 90 &&
    !wasTriggeredToday(todayIso, 'morning')
  ) {
    const ok = await sendGardenNotification(
      `Pengingat Siram Pagi (${state.notificationSettings.morningWateringTime} WIB)`,
      `Piket ${todayDay}: ${picketList}. Lakukan penyiraman pagi bedengan Kebun IRMA.`,
      `morning-${todayIso}`,
    );
    if (ok) {
      markTriggeredToday(todayIso, 'morning');
      sentCount += 1;
    }
  }

  const pendingEvening = state.careReminders.find(
    (r) => r.type === 'Siram Sore' && !r.completedToday,
  );
  if (
    pendingEvening &&
    nowMinutes >= eveningMin &&
    nowMinutes <= eveningMin + 90 &&
    !wasTriggeredToday(todayIso, 'evening')
  ) {
    const ok = await sendGardenNotification(
      `Pengingat Siram Sore & Catat Jurnal (${state.notificationSettings.eveningWateringTime} WIB)`,
      `Piket ${todayDay}: ${picketList}. Siram sore lalu isi jurnal harian di aplikasi KEMAS.`,
      `evening-${todayIso}`,
    );
    if (ok) {
      markTriggeredToday(todayIso, 'evening');
      sentCount += 1;
    }
  }

  const pendingFert = state.careReminders.find(
    (r) => r.type === 'Pemupukan' && !r.completedToday,
  );
  if (
    pendingFert &&
    todayPicket?.fertilizingDay &&
    nowMinutes >= eveningMin - 30 &&
    nowMinutes <= eveningMin + 90 &&
    !wasTriggeredToday(todayIso, 'fertilize')
  ) {
    const ok = await sendGardenNotification(
      `Jadwal Pemupukan Organik (${todayDay})`,
      `Agenda hari ${todayDay}: ${todayPicket.fertilizingNote || pendingFert.frequencyLabel}.`,
      `fertilize-${todayIso}`,
    );
    if (ok) {
      markTriggeredToday(todayIso, 'fertilize');
      sentCount += 1;
    }
  }

  if (
    todayDay === state.notificationSettings.weeklyHealthPushDay &&
    nowMinutes >= 15 * 60 &&
    nowMinutes <= 18 * 60 &&
    !wasTriggeredToday(todayIso, 'weekly-health')
  ) {
    const latest = [...state.journals].sort((a, b) => b.date.localeCompare(a.date))[0];
    const body = latest
      ? `Pembaruan mingguan (${latest.date}): tinggi rata-rata ${((latest.sample1Cm + latest.sample2Cm + latest.sample3Cm) / 3).toFixed(1)} cm, ${latest.leafCount} daun.`
      : 'Periksa rekap pertumbuhan mingguan Kebun IRMA hari ini.';
    const ok = await sendGardenNotification(
      'Pengingat Rekap Kesehatan Tanaman Mingguan',
      body,
      `weekly-${todayIso}`,
    );
    if (ok) {
      markTriggeredToday(todayIso, 'weekly-health');
      sentCount += 1;
    }
  }

  return sentCount;
}

const ICS_DAY_MAP: Record<PicketDay, string> = {
  Senin: 'MO',
  Selasa: 'TU',
  Rabu: 'WE',
  Kamis: 'TH',
  Jumat: 'FR',
  Sabtu: 'SA',
  Minggu: 'SU',
};

function formatIcsTime(hhmm: string, fallback: string): string {
  const clean = (hhmm || fallback).replace(':', '');
  return `${clean.padEnd(4, '0')}00`;
}

export function downloadPicketAlarmIcs(state: GardenState): void {
  if (typeof window === 'undefined') return;
  const now = new Date();
  const baseDate = toLocalIsoDate(now).replace(/-/g, '');
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const morningT = formatIcsTime(state.notificationSettings.morningWateringTime, '0630');
  const eveningT = formatIcsTime(state.notificationSettings.eveningWateringTime, '1600');
  const weeklyByDay = ICS_DAY_MAP[state.notificationSettings.weeklyHealthPushDay] || 'FR';

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KEMAS IRMA SMAN 2 Ciamis//Pengingat Piket//ID',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:kemas-siram-pagi-${baseDate}@sman2ciamis`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Jakarta:${baseDate}T${morningT}`,
    'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
    'SUMMARY:Piket Siram Pagi Kebun IRMA SMAN 2 Ciamis',
    'DESCRIPTION:Pengingat menyiram tanaman kebun pagi hari (KEMAS IRMA Nurul Ihsan).',
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:10 menit lagi jadwal siram pagi Kebun IRMA',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:kemas-siram-sore-${baseDate}@sman2ciamis`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Jakarta:${baseDate}T${eveningT}`,
    'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR',
    'SUMMARY:Piket Siram Sore & Catat Jurnal Kebun IRMA',
    'DESCRIPTION:Siram sore tanaman lalu catat jurnal harian dan foto perkembangan di aplikasi KEMAS.',
    'BEGIN:VALARM',
    'TRIGGER:-PT10M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Waktunya siram sore & catat jurnal Kebun IRMA',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:kemas-mingguan-${baseDate}@sman2ciamis`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Jakarta:${baseDate}T163000`,
    `RRULE:FREQ=WEEKLY;BYDAY=${weeklyByDay}`,
    'SUMMARY:Rekap Kesehatan Mingguan Kebun IRMA',
    'DESCRIPTION:Cek perkembangan tinggi sampel dan paraf pembina di aplikasi KEMAS.',
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Waktunya cek kesehatan tanaman mingguan Kebun IRMA',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], {type: 'text/calendar;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Jadwal-Pengingat-Piket-Kebun-IRMA.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface SmartAlert {
  id: string;
  severity: 'info' | 'warning' | 'urgent';
  category: 'Penyiraman' | 'Pemupukan' | 'Kesehatan Mingguan' | 'Sinkronisasi';
  title: string;
  description: string;
  actionLabel?: string;
}

export function computeActiveAlerts(state: GardenState, pendingSyncCount: number, isOnline: boolean): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const todayDay = getIndonesianDayName();
  const todayPicket = state.picketSchedule.find((p) => p.day === todayDay);

  if (!isOnline) {
    alerts.push({
      id: 'alert-offline',
      severity: 'warning',
      category: 'Sinkronisasi',
      title: 'Mode Offline Aktif',
      description:
        pendingSyncCount > 0
          ? `${pendingSyncCount} catatan tersimpan lokal dan akan otomatis disinkronkan saat koneksi kembali.`
          : 'Aplikasi berjalan penuh secara lokal tanpa internet. Catatan baru akan disimpan di perangkat.',
    });
  }

  const pendingEvening = state.careReminders.find((r) => r.type === 'Siram Sore' && !r.completedToday);
  const pendingMorning = state.careReminders.find((r) => r.type === 'Siram Pagi' && !r.completedToday);

  if (pendingMorning) {
    alerts.push({
      id: 'alert-morning-water',
      severity: 'urgent',
      category: 'Penyiraman',
      title: `Pengingat Siram Pagi (${state.notificationSettings.morningWateringTime} WIB)`,
      description: `Petugas piket hari ${todayDay}: ${todayPicket?.members.slice(0, 2).join(', ') ?? 'Petugas Sukarela'}.`,
      actionLabel: 'Tandai Sudah Disiram',
    });
  }

  if (pendingEvening) {
    alerts.push({
      id: 'alert-evening-water',
      severity: 'warning',
      category: 'Penyiraman',
      title: `Jadwal Siram Sore & Isi Jurnal (${state.notificationSettings.eveningWateringTime} WIB)`,
      description: `Sesuai aturan IRMA, isi jurnal harian tepat setelah menyiram sore di semua bedengan.`,
      actionLabel: 'Tandai Selesai',
    });
  }

  const pendingFert = state.careReminders.find((r) => r.type === 'Pemupukan' && !r.completedToday);
  if (pendingFert && (todayPicket?.fertilizingDay || true)) {
    alerts.push({
      id: 'alert-fertilize',
      severity: 'info',
      category: 'Pemupukan',
      title: `Jadwal Pemupukan Organik (${pendingFert.plotName})`,
      description: `${pendingFert.frequencyLabel}. Berikan nutrisi di area perakaran pada sore hari.`,
      actionLabel: 'Catat Pemupukan',
    });
  }

  const latestJournal = [...state.journals].sort((a, b) => b.date.localeCompare(a.date))[0];
  const avgHeight = latestJournal
    ? ((latestJournal.sample1Cm + latestJournal.sample2Cm + latestJournal.sample3Cm) / 3).toFixed(1)
    : '0';

  alerts.push({
    id: 'alert-weekly-health',
    severity: 'info',
    category: 'Kesehatan Mingguan',
    title: `Ringkasan Kesehatan Tanaman Mingguan (${state.notificationSettings.weeklyHealthPushDay})`,
    description: latestJournal
      ? `Rata-rata tinggi sampel ${avgHeight} cm (${latestJournal.leafCount} daun) · Kondisi: ${latestJournal.condition}.`
      : 'Belum ada pengukuran mingguan tercatat.',
  });

  return alerts;
}
