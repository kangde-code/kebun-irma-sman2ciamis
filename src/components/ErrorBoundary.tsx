import React from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: '', isQuotaError: false};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Terjadi kendala pada aplikasi.';
    let parsedMessage = raw;
    let isQuotaError = raw.includes('Quota exceeded');

    try {
      const parsed = JSON.parse(raw) as {error?: string; operationType?: string; path?: string};
      if (parsed?.error) {
        isQuotaError = parsed.error.includes('Quota exceeded');
        if (parsed.error.includes('Missing or insufficient permissions')) {
          parsedMessage =
            'Akses Firestore ditolak oleh aturan keamanan. Pastikan Anda masuk dengan akun Google yang emailnya terverifikasi.';
        } else {
          parsedMessage = parsed.error;
        }
      }
    } catch {
      // keep raw message
    }

    return {
      hasError: true,
      message: parsedMessage,
      isQuotaError,
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700 shrink-0">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                {this.state.isQuotaError
                  ? 'Kuota Harian Firestore Tercapai'
                  : 'Terjadi Gangguan Sinkronisasi Data'}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {this.state.isQuotaError
                  ? 'Batas pembacaan gratis harian Firestore telah tercapai dan akan direset keesokan hari. Data lokal Anda tetap aman tersimpan di perangkat.'
                  : this.state.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-900 transition-colors"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Muat Ulang Aplikasi
          </button>
        </div>
      </div>
    );
  }
}
