export const VERCEL_PUBLIC_URL = 'https://kemas.vercel.app';
const LEGACY_VERCEL_URL = 'https://kebun-irma-sman2ciamis.vercel.app';
export const AI_STUDIO_SHARED_URL =
  'https://ais-pre-bwkk7wuf7lf3mdlqjljh2h-576365272641.asia-east1.run.app';

const QR_BASE_STORAGE_KEY = 'irma_qr_public_base_url';

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return VERCEL_PUBLIC_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isPrivatePreviewOrigin(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.startsWith('ais-dev-')
  );
}

export function getQrBaseUrl(): string {
  if (typeof window === 'undefined') return VERCEL_PUBLIC_URL;
  try {
    const saved = window.localStorage.getItem(QR_BASE_STORAGE_KEY);
    if (saved && /^https?:\/\//i.test(saved) && !saved.includes('ais-dev-')) {
      const normalized = normalizeBaseUrl(saved);
      if (normalized === LEGACY_VERCEL_URL) {
        window.localStorage.setItem(QR_BASE_STORAGE_KEY, VERCEL_PUBLIC_URL);
        return VERCEL_PUBLIC_URL;
      }
      return normalized;
    }
  } catch {
    // Ignore storage access errors
  }

  if (isPrivatePreviewOrigin()) {
    return VERCEL_PUBLIC_URL;
  }

  return normalizeBaseUrl(window.location.origin);
}

export function saveQrBaseUrl(url: string): string {
  const normalized = normalizeBaseUrl(url);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(QR_BASE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors
    }
  }
  return normalized;
}

export function buildPlantQrUrl(slug: string, baseOverride?: string): string {
  const base = normalizeBaseUrl(baseOverride || getQrBaseUrl());
  return `${base}/?tanaman=${encodeURIComponent(slug)}`;
}
