import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {INITIAL_GARDEN_STATE} from './src/data/seedData.ts';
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
} from './src/types/garden.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const DB_FILE = path.join(DATA_DIR, 'irma-garden-db.json');

function loadDatabase(): GardenState {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as GardenState;
      if (parsed && Array.isArray(parsed.plants) && Array.isArray(parsed.journals)) {
        return {
          ...parsed,
          picketSchedule: structuredClone(INITIAL_GARDEN_STATE.picketSchedule),
        };
      }
    }
  } catch (err) {
    console.warn('Database read fallback to seed:', err);
  }
  return structuredClone(INITIAL_GARDEN_STATE);
}

function saveDatabase(state: GardenState): void {
  try {
    fs.mkdirSync(DATA_DIR, {recursive: true});
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Database disk write skipped (using memory):', err);
  }
}

let gardenState: GardenState = loadDatabase();

function upsertById<T extends {id: string}>(list: T[], item: T, prepend = false): T[] {
  const exists = list.some((entry) => entry.id === item.id);
  if (exists) {
    return list.map((entry) => (entry.id === item.id ? item : entry));
  }
  return prepend ? [item, ...list] : [...list, item];
}

function applyMutation(state: GardenState, mutation: SyncMutation): GardenState {
  const next = structuredClone(state);
  switch (mutation.action) {
    case 'ADD_JOURNAL': {
      const entry = mutation.payload as DailyJournalEntry;
      if (entry && entry.id) {
        next.journals = upsertById(next.journals, entry, false).sort((a, b) =>
          a.date.localeCompare(b.date),
        );
      }
      break;
    }
    case 'DELETE_JOURNAL': {
      const payload = mutation.payload as {id?: string};
      if (payload?.id) {
        next.journals = next.journals.filter((j) => j.id !== payload.id);
      }
      break;
    }
    case 'TOGGLE_JOURNAL_PARAF': {
      const payload = mutation.payload as {id?: string; supervisorInitials?: string};
      if (payload?.id) {
        next.journals = next.journals.map((j) =>
          j.id === payload.id
            ? {...j, supervisorInitials: String(payload.supervisorInitials ?? '').slice(0, 16)}
            : j,
        );
      }
      break;
    }
    case 'TOGGLE_REMINDER': {
      const payload = mutation.payload as {id: string; completedToday: boolean; lastCompletedAt?: string};
      if (payload && payload.id) {
        next.careReminders = next.careReminders.map((r: CareTaskReminder) =>
          r.id === payload.id
            ? {
                ...r,
                completedToday: payload.completedToday,
                lastCompletedAt: payload.lastCompletedAt ?? r.lastCompletedAt,
              }
            : r,
        );
      }
      break;
    }
    case 'ADD_HARVEST': {
      const harvest = mutation.payload as HarvestRecord;
      if (harvest && harvest.id) {
        next.harvests = upsertById(next.harvests, harvest, true);
      }
      break;
    }
    case 'DELETE_HARVEST': {
      const payload = mutation.payload as {id?: string};
      if (payload?.id) {
        next.harvests = next.harvests.filter((h) => h.id !== payload.id);
      }
      break;
    }
    case 'ADD_FINANCE': {
      const fin = mutation.payload as FinanceRecord;
      if (fin && fin.id) {
        next.finances = upsertById(next.finances, fin, false);
      }
      break;
    }
    case 'DELETE_FINANCE': {
      const payload = mutation.payload as {id?: string};
      if (payload?.id) {
        next.finances = next.finances.filter((f) => f.id !== payload.id);
      }
      break;
    }
    case 'ADD_PHOTO': {
      const photo = mutation.payload as PhotoDocRecord;
      if (photo && photo.id) {
        next.photos = upsertById(next.photos, photo, true);
      }
      break;
    }
    case 'DELETE_PHOTO': {
      const payload = mutation.payload as {id?: string};
      if (payload?.id) {
        next.photos = next.photos.filter((p) => p.id !== payload.id);
      }
      break;
    }
    case 'TOGGLE_PHOTO_VERIFY': {
      const payload = mutation.payload as {id?: string; verifiedByAdvisor?: boolean};
      if (payload?.id) {
        next.photos = next.photos.map((p) =>
          p.id === payload.id ? {...p, verifiedByAdvisor: Boolean(payload.verifiedByAdvisor)} : p,
        );
      }
      break;
    }
    case 'ADD_PLANT': {
      const plant = mutation.payload as PlantProfile;
      if (plant && plant.id) {
        next.plants = upsertById(next.plants, plant, false);
      }
      break;
    }
    case 'LOG_WEEKLY_REPORT': {
      const report = mutation.payload as WeeklyReportLog;
      if (report && report.id) {
        next.weeklyReports = upsertById(next.weeklyReports, report, true);
      }
      break;
    }
    case 'DELETE_WEEKLY_REPORT': {
      const payload = mutation.payload as {id?: string};
      if (payload?.id) {
        next.weeklyReports = next.weeklyReports.filter((r) => r.id !== payload.id);
      }
      break;
    }
    case 'UPDATE_REFLECTION': {
      const reflection = mutation.payload as CycleReflection;
      if (reflection) {
        next.cycleReflection = reflection;
      }
      break;
    }
    case 'UPDATE_NOTIF_SETTINGS': {
      const settings = mutation.payload as NotificationSettings;
      if (settings) {
        next.notificationSettings = settings;
      }
      break;
    }
    case 'REPLACE_STATE': {
      const fullState = mutation.payload as GardenState;
      if (fullState && Array.isArray(fullState.plants)) {
        return {
          ...fullState,
          updatedAt: new Date().toISOString(),
        };
      }
      break;
    }
  }
  next.updatedAt = new Date().toISOString();
  return next;
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '10mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, timestamp: new Date().toISOString()});
  });

  app.get('/api/state', (_req, res) => {
    res.json(gardenState);
  });

  app.post('/api/sync', (req, res) => {
    const body = req.body as {mutations?: SyncMutation[]};
    const mutations = Array.isArray(body?.mutations) ? body.mutations : [];
    for (const m of mutations) {
      gardenState = applyMutation(gardenState, m);
    }
    saveDatabase(gardenState);
    res.json({
      syncedCount: mutations.length,
      state: gardenState,
      serverTimestamp: new Date().toISOString(),
    });
  });

  const httpServer = http.createServer(app);

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    app.get('/@vite/client', (req, res, next) => {
      const host = String(req.headers.host || '');
      const fwdHost = String(req.headers['x-forwarded-host'] || '');
      const isCloudRunProxy =
        host.includes('.run.app') ||
        fwdHost.includes('.run.app') ||
        Boolean(process.env.K_SERVICE);

      if (hmrDisabled || isCloudRunProxy) {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
      if (el.getAttribute('data-vite-dev-id') === id) el.remove();
    });
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
        return;
      }
      next();
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: hmrDisabled ? false : {server: httpServer},
        ...(hmrDisabled ? {hmr: false} : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Kebun IRMA server listening on http://localhost:${PORT}`);
  });
}

startServer();
