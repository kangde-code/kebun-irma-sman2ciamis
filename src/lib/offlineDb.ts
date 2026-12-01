import type {GardenState, SyncMutation} from '../types/garden';

const DB_NAME = 'irma_kebun_offline_v1';
const DB_VERSION = 1;
const STATE_STORE = 'app_state';
const QUEUE_STORE = 'sync_queue';
const STATE_KEY = 'current';
const LS_STATE_KEY = 'irma_kebun_state_fallback';
const LS_QUEUE_KEY = 'irma_kebun_queue_fallback';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE);
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        db.createObjectStore(QUEUE_STORE, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function readOfflineState(): Promise<GardenState | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STATE_STORE, 'readonly');
      const store = tx.objectStore(STATE_STORE);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as GardenState) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_STATE_KEY);
      return raw ? (JSON.parse(raw) as GardenState) : null;
    } catch {
      return null;
    }
  }
}

export async function writeOfflineState(state: GardenState): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STATE_STORE, 'readwrite');
      tx.objectStore(STATE_STORE).put(state, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(LS_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }
}

export async function readSyncQueue(): Promise<SyncMutation[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readonly');
      const req = tx.objectStore(QUEUE_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as SyncMutation[]) ?? [];
        items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as SyncMutation[]) : [];
    } catch {
      return [];
    }
  }
}

export async function enqueueSyncMutation(mutation: SyncMutation): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).put(mutation);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const existing = await readSyncQueue();
    existing.push(mutation);
    try {
      localStorage.setItem(LS_QUEUE_KEY, JSON.stringify(existing));
    } catch {
      // ignore
    }
  }
}

export async function clearSyncQueue(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QUEUE_STORE, 'readwrite');
      tx.objectStore(QUEUE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.removeItem(LS_QUEUE_KEY);
  }
}

export function compressImageFile(file: File, maxDim = 820, quality = 0.74): Promise<string> {
  const MAX_DATA_URL_LENGTH = 180_000;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let {width, height} = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result).slice(0, MAX_DATA_URL_LENGTH));
          return;
        }

        let currentWidth = width;
        let currentHeight = height;
        let currentQuality = quality;
        let dataUrl = '';

        for (let attempt = 0; attempt < 5; attempt++) {
          canvas.width = currentWidth;
          canvas.height = currentHeight;
          ctx.clearRect(0, 0, currentWidth, currentHeight);
          ctx.drawImage(img, 0, 0, currentWidth, currentHeight);
          dataUrl = canvas.toDataURL('image/jpeg', currentQuality);
          if (dataUrl.length <= MAX_DATA_URL_LENGTH) {
            break;
          }
          currentQuality = Math.max(0.4, currentQuality - 0.12);
          currentWidth = Math.max(320, Math.round(currentWidth * 0.8));
          currentHeight = Math.max(320, Math.round(currentHeight * 0.8));
        }

        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memproses gambar'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar'));
    reader.readAsDataURL(file);
  });
}
