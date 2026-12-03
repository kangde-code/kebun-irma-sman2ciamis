import {useCallback, useEffect, useRef, useState} from 'react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {INITIAL_GARDEN_STATE} from '../data/seedData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  clearSyncQueue,
  enqueueSyncMutation,
  readOfflineState,
  readSyncQueue,
  writeOfflineState,
} from '../lib/offlineDb';
import type {
  CareTaskReminder,
  CycleReflection,
  DailyJournalEntry,
  FinanceRecord,
  GardenState,
  HarvestRecord,
  NotificationSettings,
  PhotoDocRecord,
  PlantProfile,
  SyncMutation,
  WeeklyReportLog,
} from '../types/garden';
import {useOnlineStatus} from './usePWAInstall';

const VALID_STAGES = new Set([
  'Persiapan',
  'Semai',
  'Pindah tanam',
  'Pemeliharaan',
  'Panen',
  'Pengolahan/Pemasaran',
]);

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function toIsoString(val: unknown, fallback: string): string {
  if (typeof val === 'string' && val.length > 0) return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return fallback;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function buildPlantDoc(p: PlantProfile, uid: string, withServerTimestamps = true) {
  const safeSlug =
    p.slug
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 128) || 'tanaman-irma';

  return {
    id: sanitizeId(p.id, 'plant'),
    slug: safeSlug,
    name: (p.name || 'Sayuran Kebun').trim().slice(0, 100),
    latinName: (p.latinName || 'Species sp.').trim().slice(0, 120),
    variety: (p.variety || 'Organik Kebun IRMA').trim().slice(0, 120),
    plotName: (p.plotName || 'Bedengan Kebun').trim().slice(0, 80),
    imageUrl: (p.imageUrl || '/src/assets/images/crop_selada_hijau_1796099022565.jpg').slice(0, 195000),
    plantedDate: (p.plantedDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
    cycleNumber: clampInt(p.cycleNumber, 1, 100, 1),
    stage: VALID_STAGES.has(p.stage) ? p.stage : 'Pemeliharaan',
    origin: (p.origin || '').slice(0, 1500),
    cultivationProcess: Array.isArray(p.cultivationProcess) ? p.cultivationProcess.slice(0, 20) : [],
    utilization: Array.isArray(p.utilization)
      ? p.utilization.slice(0, 20).map((u) => String(u).slice(0, 400))
      : [],
    harvestCycleDays: clampInt(p.harvestCycleDays, 1, 365, 35),
    germinationDays: (p.germinationDays || '3-7 hari').slice(0, 60),
    transplantDays: (p.transplantDays || '10-14 HSS').slice(0, 60),
    nutritionNeeds: p.nutritionNeeds || {
      phRange: '6.0 - 6.8',
      fertilizer: 'POC organik',
      wateringFrequency: '2x sehari',
      sunlight: '5-6 jam/hari',
      spacing: '20 x 20 cm',
      specialNotes: '',
    },
    isPublic: true,
    authorUid: uid,
    ...(withServerTimestamps ? {createdAt: serverTimestamp(), updatedAt: serverTimestamp()} : {}),
  };
}

function buildJournalDoc(j: DailyJournalEntry, uid: string) {
  const recorder = (j.recorderName || '').trim().slice(0, 120);
  const photoId = j.photoId ? sanitizeId(j.photoId, 'p') : '';
  return {
    id: sanitizeId(j.id, 'j'),
    date: (j.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    dayName: (j.dayName && j.dayName.length >= 3 ? j.dayName : 'Senin').slice(0, 20),
    weekNumber: clampInt(j.weekNumber, 1, 52, 1),
    stage: VALID_STAGES.has(j.stage) ? j.stage : 'Pemeliharaan',
    plantId: (j.plantId || 'plant-selada').slice(0, 128),
    petugas: Array.isArray(j.petugas)
      ? j.petugas.slice(0, 20).map((m) => String(m).slice(0, 80))
      : [],
    weather: j.weather === 'Berawan' || j.weather === 'Hujan' ? j.weather : 'Cerah',
    activities: {
      siramPagi: Boolean(j.activities?.siramPagi),
      siramSore: Boolean(j.activities?.siramSore),
      gulma: Boolean(j.activities?.gulma),
      pupuk: Boolean(j.activities?.pupuk),
      hama: Boolean(j.activities?.hama),
    },
    sample1Cm: clampNum(j.sample1Cm, 0, 500, 0),
    sample2Cm: clampNum(j.sample2Cm, 0, 500, 0),
    sample3Cm: clampNum(j.sample3Cm, 0, 500, 0),
    leafCount: clampInt(j.leafCount, 0, 500, 0),
    condition: (j.condition || 'Segar, baik').trim().slice(0, 240) || 'Segar, baik',
    issueAndAction: (j.issueAndAction || '').slice(0, 600),
    documented: Boolean(j.documented),
    ...(photoId ? {photoId} : {}),
    supervisorInitials: (j.supervisorInitials || '').slice(0, 16),
    ...(recorder ? {recorderName: recorder} : {}),
    isClubShared: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildCareReminderDoc(r: CareTaskReminder, uid: string) {
  return {
    id: sanitizeId(r.id, 'rem'),
    type: r.type,
    plantId: (r.plantId || 'plant-selada').slice(0, 128),
    plantName: (r.plantName || 'Tanaman Kebun').slice(0, 120),
    plotName: (r.plotName || 'Bedengan A1-C1').slice(0, 120),
    dueTime: (r.dueTime || '06:30').slice(0, 10),
    dueDate: (r.dueDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
    frequencyLabel: (r.frequencyLabel || 'Harian').slice(0, 120),
    completedToday: Boolean(r.completedToday),
    ...(r.lastCompletedAt ? {lastCompletedAt: r.lastCompletedAt.slice(0, 40)} : {}),
    isClubShared: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildHarvestDoc(h: HarvestRecord, uid: string) {
  return {
    id: sanitizeId(h.id, 'h'),
    date: (h.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    monthKey: (h.monthKey || new Date().toISOString().slice(0, 7)).slice(0, 10),
    cycle: clampInt(h.cycle, 1, 100, 1),
    plantId: (h.plantId || 'plant-selada').slice(0, 128),
    plantName: (h.plantName || 'Sayuran').slice(0, 120),
    quantityPlants: clampInt(h.quantityPlants, 0, 10000, 0),
    weightGrams: clampInt(h.weightGrams, 0, 1000000, 0),
    quality: h.quality === 'Sedang' || h.quality === 'Kurang' ? h.quality : 'Baik',
    utilization:
      h.utilization === 'Dibagikan' || h.utilization === 'Diolah' ? h.utilization : 'Dijual',
    officer: (h.officer || 'Anggota IRMA').trim().slice(0, 120) || 'Anggota IRMA',
    notes: (h.notes || '').slice(0, 400),
    isClubShared: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildFinanceDoc(f: FinanceRecord, uid: string) {
  return {
    id: sanitizeId(f.id, 'f'),
    date: (f.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    description: (f.description || 'Transaksi Kebun').trim().slice(0, 240) || 'Transaksi Kebun',
    quantity: clampInt(f.quantity, 0, 100000, 0),
    unitPrice: clampInt(f.unitPrice, 0, 100000000, 0),
    income: clampInt(f.income, 0, 1000000000, 0),
    expense: clampInt(f.expense, 0, 1000000000, 0),
    treasurerInitials: (f.treasurerInitials || 'BD').slice(0, 16),
    isClubShared: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildPhotoDoc(p: PhotoDocRecord, uid: string) {
  return {
    id: sanitizeId(p.id, 'p'),
    weekNumber: clampInt(p.weekNumber, 1, 52, 1),
    date: (p.date || new Date().toISOString().slice(0, 10)).slice(0, 20),
    stage: VALID_STAGES.has(p.stage) ? p.stage : 'Pemeliharaan',
    contentType: p.contentType === 'Video' || p.contentType === 'Reels' ? p.contentType : 'Foto',
    officer: (p.officer || 'IT IRMA').trim().slice(0, 120) || 'IT IRMA',
    caption: (p.caption || 'Dokumentasi kebun IRMA').trim().slice(0, 500) || 'Dokumentasi kebun IRMA',
    imageUrl: (p.imageUrl || '/src/assets/images/hero_garden_irma_1796099022338.jpg').slice(0, 195000),
    instagramUrl: (p.instagramUrl || 'https://instagram.com/irma.sman2ciamis').slice(0, 300),
    verifiedByAdvisor: Boolean(p.verifiedByAdvisor),
    isClubShared: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildWeeklyReportDoc(w: WeeklyReportLog, uid: string) {
  return {
    id: sanitizeId(w.id, 'wr'),
    weekNumber: clampInt(w.weekNumber, 1, 52, 1),
    dateRange: (w.dateRange || 'Minggu Berjalan').trim().slice(0, 80) || 'Minggu Berjalan',
    recorderName: (w.recorderName || 'Tim Kebun IRMA').trim().slice(0, 120) || 'Tim Kebun IRMA',
    pancaWaluyaReflection: (w.pancaWaluyaReflection || '').slice(0, 800),
    instagramLink: (w.instagramLink || '').slice(0, 300),
    summaryText: (w.summaryText || '').slice(0, 1200),
    sentVia: (w.sentVia || 'Aplikasi Kebun IRMA').slice(0, 100),
    sentAt: (w.sentAt || new Date().toISOString()).slice(0, 40),
    isClubShared: true,
    authorUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function sanitizeNotificationSettings(s: NotificationSettings): NotificationSettings {
  return {
    morningWateringTime: (s.morningWateringTime || '06:30').slice(0, 10),
    eveningWateringTime: (s.eveningWateringTime || '16:15').slice(0, 10),
    fertilizerIntervalDays: clampInt(s.fertilizerIntervalDays, 1, 60, 7),
    weeklyHealthPushDay: s.weeklyHealthPushDay || 'Jumat',
    pushEnabled: Boolean(s.pushEnabled),
    ...(s.lastHealthPushSentAt ? {lastHealthPushSentAt: s.lastHealthPushSentAt.slice(0, 40)} : {}),
  };
}

export function useGardenStore() {
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<GardenState>(INITIAL_GARDEN_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const stateRef = useRef<GardenState>(INITIAL_GARDEN_STATE);
  const userRef = useRef<User | null>(null);
  const syncingRef = useRef(false);
  const seededUidRef = useRef<string | null>(null);
  const seedPromiseRef = useRef<Promise<void> | null>(null);

  const updateLocalState = useCallback(async (updater: (prev: GardenState) => GardenState) => {
    const next = updater(stateRef.current);
    next.updatedAt = new Date().toISOString();
    stateRef.current = next;
    setState(next);
    await writeOfflineState(next);
  }, []);

  const ensureFirestoreSeeded = useCallback(async (currentUser: User) => {
    if (!currentUser.emailVerified || !navigator.onLine) return;
    if (seededUidRef.current === currentUser.uid) return;
    if (seedPromiseRef.current) {
      await seedPromiseRef.current;
      return;
    }

    const runSeed = async () => {
      const configRef = doc(db, 'clubConfig', 'main');
      let configSnap;
      try {
        configSnap = await getDoc(configRef);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'clubConfig/main');
      }

      if (configSnap.exists()) {
        seededUidRef.current = currentUser.uid;
        return;
      }

      const [plantsSnap, journalsSnap, remSnap, harvestsSnap, finSnap, photosSnap, reportsSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'plants'), where('isPublic', '==', true))).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'plants'),
          ),
          getDocs(query(collection(db, 'journals'), where('isClubShared', '==', true))).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'journals'),
          ),
          getDocs(query(collection(db, 'careReminders'), where('isClubShared', '==', true))).catch(
            (err) => handleFirestoreError(err, OperationType.LIST, 'careReminders'),
          ),
          getDocs(query(collection(db, 'harvests'), where('isClubShared', '==', true))).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'harvests'),
          ),
          getDocs(query(collection(db, 'finances'), where('isClubShared', '==', true))).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'finances'),
          ),
          getDocs(query(collection(db, 'photos'), where('isClubShared', '==', true))).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, 'photos'),
          ),
          getDocs(query(collection(db, 'weeklyReports'), where('isClubShared', '==', true))).catch(
            (err) => handleFirestoreError(err, OperationType.LIST, 'weeklyReports'),
          ),
        ]);

      const batch = writeBatch(db);
      let hasWrites = false;

      const existingPlantIds = new Set(plantsSnap.docs.map((d) => d.id));
      for (const p of INITIAL_GARDEN_STATE.plants) {
        if (!existingPlantIds.has(p.id)) {
          batch.set(doc(db, 'plants', p.id), buildPlantDoc(p, currentUser.uid));
          hasWrites = true;
        }
      }

      const existingJournalIds = new Set(journalsSnap.docs.map((d) => d.id));
      for (const j of INITIAL_GARDEN_STATE.journals) {
        if (!existingJournalIds.has(j.id)) {
          batch.set(doc(db, 'journals', j.id), buildJournalDoc(j, currentUser.uid));
          hasWrites = true;
        }
      }

      const existingRemIds = new Set(remSnap.docs.map((d) => d.id));
      for (const r of INITIAL_GARDEN_STATE.careReminders) {
        if (!existingRemIds.has(r.id)) {
          batch.set(doc(db, 'careReminders', r.id), buildCareReminderDoc(r, currentUser.uid));
          hasWrites = true;
        }
      }

      const existingHarvestIds = new Set(harvestsSnap.docs.map((d) => d.id));
      for (const h of INITIAL_GARDEN_STATE.harvests) {
        if (!existingHarvestIds.has(h.id)) {
          batch.set(doc(db, 'harvests', h.id), buildHarvestDoc(h, currentUser.uid));
          hasWrites = true;
        }
      }

      const existingFinIds = new Set(finSnap.docs.map((d) => d.id));
      for (const f of INITIAL_GARDEN_STATE.finances) {
        if (!existingFinIds.has(f.id)) {
          batch.set(doc(db, 'finances', f.id), buildFinanceDoc(f, currentUser.uid));
          hasWrites = true;
        }
      }

      const existingPhotoIds = new Set(photosSnap.docs.map((d) => d.id));
      for (const p of INITIAL_GARDEN_STATE.photos) {
        if (!existingPhotoIds.has(p.id)) {
          batch.set(doc(db, 'photos', p.id), buildPhotoDoc(p, currentUser.uid));
          hasWrites = true;
        }
      }

      const existingReportIds = new Set(reportsSnap.docs.map((d) => d.id));
      for (const wr of INITIAL_GARDEN_STATE.weeklyReports) {
        if (!existingReportIds.has(wr.id)) {
          batch.set(doc(db, 'weeklyReports', wr.id), buildWeeklyReportDoc(wr, currentUser.uid));
          hasWrites = true;
        }
      }

      batch.set(configRef, {
        id: 'main',
        cycleReflection: INITIAL_GARDEN_STATE.cycleReflection,
        notificationSettings: sanitizeNotificationSettings(INITIAL_GARDEN_STATE.notificationSettings),
        isClubShared: true,
        authorUid: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;

      if (hasWrites) {
        try {
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'initial_seed_batch');
        }
      }
      seededUidRef.current = currentUser.uid;
    };

    seedPromiseRef.current = runSeed().finally(() => {
      seedPromiseRef.current = null;
    });

    await seedPromiseRef.current;
  }, []);

  const syncViaServerApi = useCallback(async (interactive: boolean): Promise<boolean> => {
    try {
      const queue = await readSyncQueue();
      if (queue.length > 0) {
        const res = await fetch('/api/sync', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({mutations: queue}),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          return false;
        }
        const data = (await res.json()) as {syncedCount?: number; state?: GardenState};
        if (data?.state && Array.isArray(data.state.plants)) {
          stateRef.current = data.state;
          setState(data.state);
          await writeOfflineState(data.state);
        }
        await clearSyncQueue();
        setPendingCount(0);
        setLastSyncMessage(`${data.syncedCount ?? queue.length} data tersinkron otomatis ke server`);
        setTimeout(() => setLastSyncMessage(null), 4000);
        return true;
      }

      const res = await fetch('/api/state');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        return false;
      }
      const serverState = (await res.json()) as GardenState;
      if (serverState && Array.isArray(serverState.plants)) {
        if (!stateRef.current.updatedAt || serverState.updatedAt > stateRef.current.updatedAt) {
          const mergedServer: GardenState = {
            ...serverState,
            picketSchedule: INITIAL_GARDEN_STATE.picketSchedule,
          };
          stateRef.current = mergedServer;
          setState(mergedServer);
          await writeOfflineState(mergedServer);
        }
      }
      if (interactive) {
        setLastSyncMessage('Data tersinkron otomatis');
        setTimeout(() => setLastSyncMessage(null), 3000);
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const syncNow = useCallback(
    async (interactive = false) => {
      if (!navigator.onLine || syncingRef.current) return;
      const currentUser = userRef.current;
      if (!currentUser || !currentUser.emailVerified) {
        syncingRef.current = true;
        setIsSyncing(true);
        try {
          const syncedApi = await syncViaServerApi(interactive);
          if (!syncedApi && interactive) {
            setLastSyncMessage('Data tersimpan otomatis di perangkat (IndexedDB)');
            setTimeout(() => setLastSyncMessage(null), 3000);
          }
        } finally {
          syncingRef.current = false;
          setIsSyncing(false);
        }
        return;
      }

      syncingRef.current = true;
      setIsSyncing(true);
      try {
        await ensureFirestoreSeeded(currentUser);
        const queue = await readSyncQueue();
        if (queue.length > 0) {
          for (const item of queue) {
            switch (item.action) {
              case 'ADD_PLANT': {
                const plant = item.payload as PlantProfile;
                const docData = buildPlantDoc(plant, currentUser.uid);
                try {
                  await setDoc(doc(db, 'plants', docData.id), docData);
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `plants/${docData.id}`);
                }
                break;
              }
              case 'ADD_JOURNAL': {
                const journal = item.payload as DailyJournalEntry;
                const docData = buildJournalDoc(journal, currentUser.uid);
                try {
                  await setDoc(doc(db, 'journals', docData.id), docData);
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `journals/${docData.id}`);
                }
                break;
              }
              case 'DELETE_JOURNAL': {
                const {id} = item.payload as {id: string};
                const safeId = sanitizeId(id, 'j');
                const docRef = doc(db, 'journals', safeId);
                try {
                  const existing = await getDoc(docRef);
                  if (existing.exists()) {
                    await deleteDoc(docRef);
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.DELETE, `journals/${safeId}`);
                }
                break;
              }
              case 'TOGGLE_JOURNAL_PARAF': {
                const {id, supervisorInitials} = item.payload as {
                  id: string;
                  supervisorInitials: string;
                };
                const safeId = sanitizeId(id, 'j');
                const docRef = doc(db, 'journals', safeId);
                try {
                  await updateDoc(docRef, {
                    supervisorInitials: (supervisorInitials || '').slice(0, 16),
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  if (msg.includes('No document to update') || msg.includes('not-found')) {
                    const localJournal = stateRef.current.journals.find((j) => j.id === id);
                    if (localJournal) {
                      try {
                        await setDoc(docRef, buildJournalDoc(localJournal, currentUser.uid));
                      } catch (createErr) {
                        handleFirestoreError(createErr, OperationType.CREATE, `journals/${safeId}`);
                      }
                    }
                  } else {
                    handleFirestoreError(err, OperationType.UPDATE, `journals/${safeId}`);
                  }
                }
                break;
              }
              case 'TOGGLE_REMINDER': {
                const {id, completedToday, lastCompletedAt} = item.payload as {
                  id: string;
                  completedToday: boolean;
                  lastCompletedAt?: string;
                };
                const safeId = sanitizeId(id, 'rem');
                const remRef = doc(db, 'careReminders', safeId);
                try {
                  await updateDoc(remRef, {
                    completedToday: Boolean(completedToday),
                    ...(lastCompletedAt ? {lastCompletedAt: lastCompletedAt.slice(0, 40)} : {}),
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  if (msg.includes('No document to update') || msg.includes('not-found')) {
                    const localRem = stateRef.current.careReminders.find((r) => r.id === id);
                    if (localRem) {
                      try {
                        await setDoc(remRef, buildCareReminderDoc(localRem, currentUser.uid));
                      } catch (createErr) {
                        handleFirestoreError(createErr, OperationType.CREATE, `careReminders/${safeId}`);
                      }
                    }
                  } else {
                    handleFirestoreError(err, OperationType.UPDATE, `careReminders/${safeId}`);
                  }
                }
                break;
              }
              case 'ADD_HARVEST': {
                const harvest = item.payload as HarvestRecord;
                const docData = buildHarvestDoc(harvest, currentUser.uid);
                try {
                  await setDoc(doc(db, 'harvests', docData.id), docData);
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `harvests/${docData.id}`);
                }
                break;
              }
              case 'DELETE_HARVEST': {
                const {id} = item.payload as {id: string};
                const safeId = sanitizeId(id, 'h');
                const docRef = doc(db, 'harvests', safeId);
                try {
                  const existing = await getDoc(docRef);
                  if (existing.exists()) {
                    await deleteDoc(docRef);
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.DELETE, `harvests/${safeId}`);
                }
                break;
              }
              case 'ADD_FINANCE': {
                const fin = item.payload as FinanceRecord;
                const docData = buildFinanceDoc(fin, currentUser.uid);
                try {
                  await setDoc(doc(db, 'finances', docData.id), docData);
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `finances/${docData.id}`);
                }
                break;
              }
              case 'DELETE_FINANCE': {
                const {id} = item.payload as {id: string};
                const safeId = sanitizeId(id, 'f');
                const docRef = doc(db, 'finances', safeId);
                try {
                  const existing = await getDoc(docRef);
                  if (existing.exists()) {
                    await deleteDoc(docRef);
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.DELETE, `finances/${safeId}`);
                }
                break;
              }
              case 'ADD_PHOTO': {
                const photo = item.payload as PhotoDocRecord;
                const docData = buildPhotoDoc(photo, currentUser.uid);
                try {
                  await setDoc(doc(db, 'photos', docData.id), docData);
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `photos/${docData.id}`);
                }
                break;
              }
              case 'DELETE_PHOTO': {
                const {id} = item.payload as {id: string};
                const safeId = sanitizeId(id, 'p');
                const docRef = doc(db, 'photos', safeId);
                try {
                  const existing = await getDoc(docRef);
                  if (existing.exists()) {
                    await deleteDoc(docRef);
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.DELETE, `photos/${safeId}`);
                }
                break;
              }
              case 'TOGGLE_PHOTO_VERIFY': {
                const {id, verifiedByAdvisor} = item.payload as {
                  id: string;
                  verifiedByAdvisor: boolean;
                };
                const safeId = sanitizeId(id, 'p');
                const docRef = doc(db, 'photos', safeId);
                try {
                  await updateDoc(docRef, {
                    verifiedByAdvisor: Boolean(verifiedByAdvisor),
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  if (msg.includes('No document to update') || msg.includes('not-found')) {
                    const localPhoto = stateRef.current.photos.find((p) => p.id === id);
                    if (localPhoto) {
                      try {
                        await setDoc(docRef, buildPhotoDoc(localPhoto, currentUser.uid));
                      } catch (createErr) {
                        handleFirestoreError(createErr, OperationType.CREATE, `photos/${safeId}`);
                      }
                    }
                  } else {
                    handleFirestoreError(err, OperationType.UPDATE, `photos/${safeId}`);
                  }
                }
                break;
              }
              case 'LOG_WEEKLY_REPORT': {
                const report = item.payload as WeeklyReportLog;
                const docData = buildWeeklyReportDoc(report, currentUser.uid);
                try {
                  await setDoc(doc(db, 'weeklyReports', docData.id), docData);
                } catch (err) {
                  handleFirestoreError(err, OperationType.CREATE, `weeklyReports/${docData.id}`);
                }
                break;
              }
              case 'DELETE_WEEKLY_REPORT': {
                const {id} = item.payload as {id: string};
                const safeId = sanitizeId(id, 'wr');
                const docRef = doc(db, 'weeklyReports', safeId);
                try {
                  const existing = await getDoc(docRef);
                  if (existing.exists()) {
                    await deleteDoc(docRef);
                  }
                } catch (err) {
                  handleFirestoreError(err, OperationType.DELETE, `weeklyReports/${safeId}`);
                }
                break;
              }
              case 'UPDATE_REFLECTION': {
                const reflection = item.payload as CycleReflection;
                const cfgRef = doc(db, 'clubConfig', 'main');
                try {
                  await updateDoc(cfgRef, {
                    cycleReflection: reflection,
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, 'clubConfig/main');
                }
                break;
              }
              case 'UPDATE_NOTIF_SETTINGS': {
                const settings = sanitizeNotificationSettings(item.payload as NotificationSettings);
                const cfgRef = doc(db, 'clubConfig', 'main');
                try {
                  await updateDoc(cfgRef, {
                    notificationSettings: settings,
                    updatedAt: serverTimestamp(),
                  });
                } catch (err) {
                  handleFirestoreError(err, OperationType.UPDATE, 'clubConfig/main');
                }
                break;
              }
              default:
                break;
            }
          }

          await clearSyncQueue();
          setPendingCount(0);
          setLastSyncMessage(`${queue.length} data tersinkron ke Firestore`);
          setTimeout(() => setLastSyncMessage(null), 4000);
        } else if (interactive) {
          setLastSyncMessage('Data Firestore & lokal sudah mutakhir');
          setTimeout(() => setLastSyncMessage(null), 3000);
        }
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [ensureFirestoreSeeded, syncViaServerApi],
  );

  // Hydrate offline IndexedDB immediately on startup
  useEffect(() => {
    let active = true;
    (async () => {
      const cached = await readOfflineState();
      const queue = await readSyncQueue();
      if (!active) return;
      if (cached) {
        const mergedCached: GardenState = {
          ...cached,
          picketSchedule: INITIAL_GARDEN_STATE.picketSchedule,
        };
        stateRef.current = mergedCached;
        setState(mergedCached);
        await writeOfflineState(mergedCached);
      } else {
        await writeOfflineState(INITIAL_GARDEN_STATE);
      }
      setPendingCount(queue.length);
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      userRef.current = firebaseUser;
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Public listener for QR plant encyclopedia (allowed without auth by rules)
  useEffect(() => {
    if (!hydrated || !isOnline) return;
    const plantsQuery = query(collection(db, 'plants'), where('isPublic', '==', true));
    const unsub = onSnapshot(
      plantsQuery,
      (snapshot) => {
        if (snapshot.empty) return;
        const plants = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            slug: String(data.slug || ''),
            name: String(data.name || ''),
            latinName: String(data.latinName || ''),
            variety: String(data.variety || 'Organik Kebun IRMA'),
            plotName: String(data.plotName || ''),
            imageUrl: String(data.imageUrl || '/src/assets/images/crop_selada_hijau_1796099022565.jpg'),
            plantedDate: String(data.plantedDate || ''),
            cycleNumber: Number(data.cycleNumber || 1),
            stage: data.stage,
            origin: String(data.origin || ''),
            cultivationProcess: Array.isArray(data.cultivationProcess) ? data.cultivationProcess : [],
            utilization: Array.isArray(data.utilization) ? data.utilization : [],
            harvestCycleDays: Number(data.harvestCycleDays || 35),
            germinationDays: String(data.germinationDays || ''),
            transplantDays: String(data.transplantDays || ''),
            nutritionNeeds: data.nutritionNeeds || INITIAL_GARDEN_STATE.plants[0].nutritionNeeds,
          } as PlantProfile;
        });
        void updateLocalState((prev) => ({...prev, plants}));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'plants');
      },
    );
    return () => unsub();
  }, [hydrated, isOnline, updateLocalState]);

  // Automatic JSON API sync when online without active Firebase Auth session
  useEffect(() => {
    if (!hydrated || authLoading || !isOnline) return;
    if (user && user.emailVerified) return;
    void syncNow(false);
  }, [hydrated, authLoading, user, isOnline, syncNow]);

  // Authenticated Firestore realtime sync + seed + queue flush
  useEffect(() => {
    if (!hydrated || authLoading || !user || !user.emailVerified || !isOnline) return;

    let active = true;
    const unsubs: (() => void)[] = [];

    (async () => {
      await syncNow(false);
      if (!active) return;

      unsubs.push(
        onSnapshot(
          query(collection(db, 'journals'), where('isClubShared', '==', true)),
          (snap) => {
            if (snap.empty && seededUidRef.current !== user.uid) return;
            const journals: DailyJournalEntry[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: String(data.id || d.id),
                  date: String(data.date || ''),
                  dayName: String(data.dayName || 'Senin'),
                  weekNumber: Number(data.weekNumber || 1),
                  stage: data.stage,
                  plantId: String(data.plantId || 'plant-selada'),
                  petugas: Array.isArray(data.petugas) ? data.petugas : [],
                  weather: data.weather || 'Cerah',
                  activities: data.activities || {
                    siramPagi: false,
                    siramSore: false,
                    gulma: false,
                    pupuk: false,
                    hama: false,
                  },
                  sample1Cm: Number(data.sample1Cm || 0),
                  sample2Cm: Number(data.sample2Cm || 0),
                  sample3Cm: Number(data.sample3Cm || 0),
                  leafCount: Number(data.leafCount || 0),
                  condition: String(data.condition || ''),
                  issueAndAction: String(data.issueAndAction || ''),
                  documented: Boolean(data.documented),
                  ...(data.photoId ? {photoId: String(data.photoId)} : {}),
                  supervisorInitials: String(data.supervisorInitials || ''),
                  ...(data.recorderName ? {recorderName: String(data.recorderName)} : {}),
                  createdAt: toIsoString(data.createdAt, new Date().toISOString()),
                } as DailyJournalEntry;
              })
              .sort((a, b) => a.date.localeCompare(b.date));
            void updateLocalState((prev) => ({...prev, journals}));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'journals'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'careReminders'), where('isClubShared', '==', true)),
          (snap) => {
            if (snap.empty) return;
            const careReminders: CareTaskReminder[] = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: String(data.id || d.id),
                type: data.type,
                plantId: String(data.plantId || ''),
                plantName: String(data.plantName || ''),
                plotName: String(data.plotName || ''),
                dueTime: String(data.dueTime || '06:30'),
                dueDate: String(data.dueDate || ''),
                frequencyLabel: String(data.frequencyLabel || ''),
                completedToday: Boolean(data.completedToday),
                ...(data.lastCompletedAt ? {lastCompletedAt: String(data.lastCompletedAt)} : {}),
              } as CareTaskReminder;
            });
            void updateLocalState((prev) => ({...prev, careReminders}));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'careReminders'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'harvests'), where('isClubShared', '==', true)),
          (snap) => {
            if (snap.empty && seededUidRef.current !== user.uid) return;
            const harvests: HarvestRecord[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: String(data.id || d.id),
                  date: String(data.date || ''),
                  monthKey: String(data.monthKey || ''),
                  cycle: Number(data.cycle || 1),
                  plantId: String(data.plantId || ''),
                  plantName: String(data.plantName || ''),
                  quantityPlants: Number(data.quantityPlants || 0),
                  weightGrams: Number(data.weightGrams || 0),
                  quality: data.quality || 'Baik',
                  utilization: data.utilization || 'Dijual',
                  officer: String(data.officer || ''),
                  notes: String(data.notes || ''),
                } as HarvestRecord;
              })
              .sort((a, b) => b.date.localeCompare(a.date));
            void updateLocalState((prev) => ({...prev, harvests}));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'harvests'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'finances'), where('isClubShared', '==', true)),
          (snap) => {
            if (snap.empty && seededUidRef.current !== user.uid) return;
            const finances: FinanceRecord[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: String(data.id || d.id),
                  date: String(data.date || ''),
                  description: String(data.description || ''),
                  quantity: Number(data.quantity || 0),
                  unitPrice: Number(data.unitPrice || 0),
                  income: Number(data.income || 0),
                  expense: Number(data.expense || 0),
                  treasurerInitials: String(data.treasurerInitials || ''),
                } as FinanceRecord;
              })
              .sort((a, b) => a.date.localeCompare(b.date));
            void updateLocalState((prev) => ({...prev, finances}));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'finances'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'photos'), where('isClubShared', '==', true)),
          (snap) => {
            if (snap.empty && seededUidRef.current !== user.uid) return;
            const photos: PhotoDocRecord[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: String(data.id || d.id),
                  weekNumber: Number(data.weekNumber || 1),
                  date: String(data.date || ''),
                  stage: data.stage,
                  contentType: data.contentType || 'Foto',
                  officer: String(data.officer || ''),
                  caption: String(data.caption || ''),
                  imageUrl: String(data.imageUrl || ''),
                  instagramUrl: String(data.instagramUrl || ''),
                  verifiedByAdvisor: Boolean(data.verifiedByAdvisor),
                } as PhotoDocRecord;
              })
              .sort((a, b) => b.date.localeCompare(a.date));
            void updateLocalState((prev) => ({...prev, photos}));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'photos'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'weeklyReports'), where('isClubShared', '==', true)),
          (snap) => {
            if (snap.empty && seededUidRef.current !== user.uid) return;
            const weeklyReports: WeeklyReportLog[] = snap.docs
              .map((d) => {
                const data = d.data();
                return {
                  id: String(data.id || d.id),
                  weekNumber: Number(data.weekNumber || 1),
                  dateRange: String(data.dateRange || ''),
                  recorderName: String(data.recorderName || 'Tim Kebun IRMA'),
                  pancaWaluyaReflection: String(data.pancaWaluyaReflection || ''),
                  instagramLink: String(data.instagramLink || ''),
                  summaryText: String(data.summaryText || ''),
                  sentVia: String(data.sentVia || ''),
                  sentAt: String(data.sentAt || ''),
                } as WeeklyReportLog;
              })
              .sort((a, b) => b.sentAt.localeCompare(a.sentAt));
            void updateLocalState((prev) => ({...prev, weeklyReports}));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'weeklyReports'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'clubConfig'), where('isClubShared', '==', true)),
          (snap) => {
            const mainDoc = snap.docs.find((d) => d.id === 'main') ?? snap.docs[0];
            if (!mainDoc) return;
            const data = mainDoc.data();
            void updateLocalState((prev) => ({
              ...prev,
              cycleReflection: (data.cycleReflection as CycleReflection) || prev.cycleReflection,
              notificationSettings:
                (data.notificationSettings as NotificationSettings) || prev.notificationSettings,
            }));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'clubConfig'),
        ),
      );
    })();

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [hydrated, authLoading, user, isOnline, syncNow, updateLocalState]);

  const commitMutation = useCallback(
    async (
      action: SyncMutation['action'],
      payload: unknown,
      updater: (prev: GardenState) => GardenState,
    ) => {
      await updateLocalState(updater);

      const mutation: SyncMutation = {
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        action,
        payload,
        createdAt: new Date().toISOString(),
      };
      await enqueueSyncMutation(mutation);
      const q = await readSyncQueue();
      setPendingCount(q.length);

      if (navigator.onLine) {
        await syncNow(false);
      }
    },
    [syncNow, updateLocalState],
  );

  const addJournal = useCallback(
    async (entry: DailyJournalEntry) => {
      await commitMutation('ADD_JOURNAL', entry, (prev) => ({
        ...prev,
        journals: [...prev.journals, entry].sort((a, b) => a.date.localeCompare(b.date)),
      }));
    },
    [commitMutation],
  );

  const deleteJournal = useCallback(
    async (id: string) => {
      await commitMutation('DELETE_JOURNAL', {id}, (prev) => ({
        ...prev,
        journals: prev.journals.filter((j) => j.id !== id),
      }));
    },
    [commitMutation],
  );

  const toggleJournalParaf = useCallback(
    async (id: string) => {
      const target = stateRef.current.journals.find((j) => j.id === id);
      if (!target) return;
      const nextInitials = target.supervisorInitials ? '' : 'DS';
      await commitMutation(
        'TOGGLE_JOURNAL_PARAF',
        {id, supervisorInitials: nextInitials},
        (prev) => ({
          ...prev,
          journals: prev.journals.map((j) =>
            j.id === id ? {...j, supervisorInitials: nextInitials} : j,
          ),
        }),
      );
    },
    [commitMutation],
  );

  const toggleReminder = useCallback(
    async (id: string) => {
      const target = stateRef.current.careReminders.find((r) => r.id === id);
      if (!target) return;
      const completedToday = !target.completedToday;
      const lastCompletedAt = completedToday ? new Date().toISOString() : target.lastCompletedAt;
      await commitMutation('TOGGLE_REMINDER', {id, completedToday, lastCompletedAt}, (prev) => ({
        ...prev,
        careReminders: prev.careReminders.map((r) =>
          r.id === id ? {...r, completedToday, lastCompletedAt} : r,
        ),
      }));
    },
    [commitMutation],
  );

  const completeRemindersByTypes = useCallback(
    async (types: CareTaskReminder['type'][]) => {
      if (types.length === 0) return;
      const targets = stateRef.current.careReminders.filter(
        (r) => types.includes(r.type) && !r.completedToday,
      );
      if (targets.length === 0) return;
      const nowIso = new Date().toISOString();
      for (const target of targets) {
        await commitMutation(
          'TOGGLE_REMINDER',
          {id: target.id, completedToday: true, lastCompletedAt: nowIso},
          (prev) => ({
            ...prev,
            careReminders: prev.careReminders.map((r) =>
              r.id === target.id ? {...r, completedToday: true, lastCompletedAt: nowIso} : r,
            ),
          }),
        );
      }
    },
    [commitMutation],
  );

  const addHarvest = useCallback(
    async (harvest: HarvestRecord, autoIncomeRupiah?: number) => {
      await commitMutation('ADD_HARVEST', harvest, (prev) => ({
        ...prev,
        harvests: [harvest, ...prev.harvests],
      }));
      if (harvest.utilization === 'Dijual' && autoIncomeRupiah && autoIncomeRupiah > 0) {
        const fin: FinanceRecord = {
          id: `f-${Date.now()}`,
          date: harvest.date,
          description: `Penjualan Panen ${harvest.plantName} (${harvest.weightGrams}g)`,
          quantity: harvest.quantityPlants,
          unitPrice: Math.round(autoIncomeRupiah / Math.max(1, harvest.quantityPlants)),
          income: autoIncomeRupiah,
          expense: 0,
          treasurerInitials: 'AUTO',
        };
        await commitMutation('ADD_FINANCE', fin, (prev) => ({
          ...prev,
          finances: [...prev.finances, fin],
        }));
      }
    },
    [commitMutation],
  );

  const deleteHarvest = useCallback(
    async (id: string) => {
      await commitMutation('DELETE_HARVEST', {id}, (prev) => ({
        ...prev,
        harvests: prev.harvests.filter((h) => h.id !== id),
      }));
    },
    [commitMutation],
  );

  const addFinance = useCallback(
    async (fin: FinanceRecord) => {
      await commitMutation('ADD_FINANCE', fin, (prev) => ({
        ...prev,
        finances: [...prev.finances, fin],
      }));
    },
    [commitMutation],
  );

  const deleteFinance = useCallback(
    async (id: string) => {
      await commitMutation('DELETE_FINANCE', {id}, (prev) => ({
        ...prev,
        finances: prev.finances.filter((f) => f.id !== id),
      }));
    },
    [commitMutation],
  );

  const addPhoto = useCallback(
    async (photo: PhotoDocRecord) => {
      await commitMutation('ADD_PHOTO', photo, (prev) => ({
        ...prev,
        photos: [photo, ...prev.photos],
      }));
    },
    [commitMutation],
  );

  const deletePhoto = useCallback(
    async (id: string) => {
      await commitMutation('DELETE_PHOTO', {id}, (prev) => ({
        ...prev,
        photos: prev.photos.filter((p) => p.id !== id),
      }));
    },
    [commitMutation],
  );

  const togglePhotoVerified = useCallback(
    async (id: string) => {
      const target = stateRef.current.photos.find((p) => p.id === id);
      if (!target) return;
      const nextVerified = !target.verifiedByAdvisor;
      await commitMutation(
        'TOGGLE_PHOTO_VERIFY',
        {id, verifiedByAdvisor: nextVerified},
        (prev) => ({
          ...prev,
          photos: prev.photos.map((p) =>
            p.id === id ? {...p, verifiedByAdvisor: nextVerified} : p,
          ),
        }),
      );
    },
    [commitMutation],
  );

  const addPlant = useCallback(
    async (plant: PlantProfile) => {
      await commitMutation('ADD_PLANT', plant, (prev) => ({
        ...prev,
        plants: [...prev.plants, plant],
      }));
    },
    [commitMutation],
  );

  const logWeeklyReport = useCallback(
    async (report: WeeklyReportLog) => {
      await commitMutation('LOG_WEEKLY_REPORT', report, (prev) => ({
        ...prev,
        weeklyReports: [report, ...prev.weeklyReports],
      }));
    },
    [commitMutation],
  );

  const deleteWeeklyReport = useCallback(
    async (id: string) => {
      await commitMutation('DELETE_WEEKLY_REPORT', {id}, (prev) => ({
        ...prev,
        weeklyReports: prev.weeklyReports.filter((r) => r.id !== id),
      }));
    },
    [commitMutation],
  );

  const updateCycleReflection = useCallback(
    async (reflection: CycleReflection) => {
      await commitMutation('UPDATE_REFLECTION', reflection, (prev) => ({
        ...prev,
        cycleReflection: reflection,
      }));
    },
    [commitMutation],
  );

  const updateNotificationSettings = useCallback(
    async (settings: NotificationSettings) => {
      await commitMutation('UPDATE_NOTIF_SETTINGS', settings, (prev) => ({
        ...prev,
        notificationSettings: settings,
      }));
    },
    [commitMutation],
  );

  return {
    state,
    hydrated,
    isCloudConnected: Boolean(user?.emailVerified),
    isOnline,
    pendingCount,
    isSyncing,
    lastSyncMessage,
    syncNow: () => syncNow(true),
    addJournal,
    deleteJournal,
    toggleJournalParaf,
    toggleReminder,
    completeRemindersByTypes,
    addHarvest,
    deleteHarvest,
    addFinance,
    deleteFinance,
    addPhoto,
    deletePhoto,
    togglePhotoVerified,
    addPlant,
    logWeeklyReport,
    deleteWeeklyReport,
    updateCycleReflection,
    updateNotificationSettings,
  };
}
