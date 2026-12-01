import React, {useState} from 'react';
import type {User} from 'firebase/auth';
import {Check, Cloud, Download, LogIn, LogOut, RefreshCw, Wifi, WifiOff} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Instal Aplikasi Offline
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Instal di iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-xl bg-white p-6 border border-slate-200 shadow-lg">
              <h3 className="text-lg font-semibold text-slate-900">Instal di iPhone / iPad</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.
                <br />
                2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-emerald-800 py-2.5 text-sm font-medium text-white hover:bg-emerald-900"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

interface SyncToolbarProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  lastSyncMessage: string | null;
  onSyncNow: () => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const SyncStatusBar: React.FC<SyncToolbarProps> = ({
  isOnline,
  pendingCount,
  isSyncing,
  lastSyncMessage,
  onSyncNow,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}) => {
  const [authBusy, setAuthBusy] = useState(false);

  const handleAuthAction = async () => {
    setAuthBusy(true);
    try {
      if (user) {
        await onSignOut();
      } else {
        await onSignIn();
      }
    } catch {
      // Popup closed or blocked
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6 lg:px-8 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-3 text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
          )}
          {isOnline ? 'Terhubung ke Jaringan' : 'Mode Offline Aktif (IndexedDB)'}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="tabular-nums">
          {pendingCount > 0
            ? `${pendingCount} perubahan menunggu sinkronisasi`
            : user
              ? 'Tersinkron ke Firestore & IndexedDB'
              : 'Tersimpan di perangkat (IndexedDB)'}
        </span>
        {lastSyncMessage && (
          <>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {lastSyncMessage}
            </span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!authLoading && (
          <button
            type="button"
            onClick={handleAuthAction}
            disabled={authBusy || (!user && !isOnline)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {user ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.email}</span>
                <LogOut className="w-3 h-3 text-slate-400" aria-hidden="true" />
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                Masuk Google (Cloud Sync)
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onSyncNow}
          disabled={!isOnline || isSyncing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          {isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
        </button>
        <PWAInstallButton />
      </div>
    </div>
  );
};
