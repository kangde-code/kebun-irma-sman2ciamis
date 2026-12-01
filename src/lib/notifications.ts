import type {GardenState, PicketDay} from '../types/garden';

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  return await Notification.requestPermission();
}

export async function sendGardenNotification(title: string, body: string, tag = 'kebun-irma'): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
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
    return false;
  }
}

export function getIndonesianDayName(date = new Date()): PicketDay {
  const days: PicketDay[] = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[date.getDay()];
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
