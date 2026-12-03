import {useCallback, useEffect, useState} from 'react';
import {
  checkAndTriggerDueNotifications,
  getNotificationPermissionSafe,
  requestNotificationPermission,
  sendGardenNotification,
} from '../lib/notifications';
import type {GardenState} from '../types/garden';

const DEVICE_PREF_KEY = 'kemas_mobile_notif_enabled';

function readInitialDevicePref(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(DEVICE_PREF_KEY);
    if (saved === '1') return true;
    if (saved === '0') return false;
  } catch {
    // ignore storage read error
  }
  return getNotificationPermissionSafe() === 'granted';
}

export function useMobileNotifications(state: GardenState, isAuthenticated: boolean) {
  const [enabled, setEnabled] = useState<boolean>(readInitialDevicePref);
  const [permission, setPermission] = useState<NotificationPermission>(getNotificationPermissionSafe);

  useEffect(() => {
    if (!isAuthenticated || !enabled) return;

    const runCheck = () => {
      void checkAndTriggerDueNotifications(state, true);
    };

    runCheck();
    const interval = window.setInterval(runCheck, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, isAuthenticated, state]);

  const toggleDeviceNotifications = useCallback(async (): Promise<{
    enabled: boolean;
    message: string;
  }> => {
    if (enabled) {
      setEnabled(false);
      try {
        window.localStorage.setItem(DEVICE_PREF_KEY, '0');
      } catch {
        // ignore
      }
      return {
        enabled: false,
        message: 'Pengingat perangkat dimatikan untuk perangkat ini.',
      };
    }

    const perm = await requestNotificationPermission();
    setPermission(perm);
    setEnabled(true);
    try {
      window.localStorage.setItem(DEVICE_PREF_KEY, '1');
    } catch {
      // ignore
    }

    const sent = await sendGardenNotification(
      'Pengingat Piket Kebun IRMA Aktif',
      'Notifikasi siram pagi/sore, pemupukan, dan cek mingguan aktif di perangkat ini.',
      'kemas-notif-welcome',
    );

    if (perm === 'granted' || sent) {
      return {
        enabled: true,
        message: 'Pengingat APK / HP aktif. Uji notifikasi telah dikirim ke perangkat ini.',
      };
    }

    return {
      enabled: true,
      message:
        'Pengingat internal diaktifkan. Jika izin notifikasi browser diblokir, unduh Alarm Kalender (.ics) agar HP tetap berbunyi tepat waktu.',
    };
  }, [enabled]);

  const sendTestReminder = useCallback(async (): Promise<boolean> => {
    const latest = [...state.journals].sort((a, b) => b.date.localeCompare(a.date))[0];
    const body = latest
      ? `Uji pengingat KEMAS (${latest.date}): rata-rata tinggi ${((latest.sample1Cm + latest.sample2Cm + latest.sample3Cm) / 3).toFixed(1)} cm · Kondisi ${latest.condition}.`
      : 'Uji pengingat piket penyiraman pagi & sore Kebun IRMA SMAN 2 Ciamis.';
    return await sendGardenNotification('Pengingat Piket Kebun IRMA', body, 'kemas-test-notif');
  }, [state.journals]);

  return {
    enabled,
    permission,
    toggleDeviceNotifications,
    sendTestReminder,
  };
}
