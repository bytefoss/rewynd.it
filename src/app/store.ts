import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { del, get, set } from 'idb-keyval';
import type { ExportData } from '../lib/model';
import type { Progress } from '../lib/parse/buildExport';
import { browserTimeZone, type RangeSetting } from '../lib/insights/time';
import { clearMediaCache } from '../features/import/mediaCache';
import { Comlink, getWorker, terminateWorker } from '../features/import/workerClient';

const IDB_KEY = 'rewynd:dataset:v1';
const SETTINGS_KEY = 'rewynd:settings';
/** Keys from before the rename to rewynd.it, moved over once so nobody loses saved data. */
const LEGACY_IDB_KEY = 'hindsight:dataset:v1';
const LEGACY_SETTINGS_KEY = 'hindsight:settings';

try {
  const old = localStorage.getItem(LEGACY_SETTINGS_KEY);
  if (old != null) {
    if (localStorage.getItem(SETTINGS_KEY) == null) localStorage.setItem(SETTINGS_KEY, old);
    localStorage.removeItem(LEGACY_SETTINGS_KEY);
  }
} catch {
  /* storage unavailable */
}

async function loadSavedDataset() {
  const data = await get(IDB_KEY);
  if (data !== undefined) return data;
  const legacy = await get(LEGACY_IDB_KEY);
  if (legacy !== undefined) {
    await set(IDB_KEY, legacy);
    await del(LEGACY_IDB_KEY);
  }
  return legacy;
}

export type Theme = 'light' | 'dark' | 'system';

interface Settings {
  theme: Theme;
  /** null = follow the browser. */
  timeZone: string | null;
  range: RangeSetting;
  blur: boolean;
  remember: boolean;
  anonymizeWrapped: boolean;
  sidebarCollapsed: boolean;
}

interface DataState {
  data: ExportData | null;
  status: 'idle' | 'importing' | 'ready' | 'error' | 'restoring';
  progress: Progress | null;
  error: string | null;
  /** True when the original archive is loaded (media available). False after restoring from IndexedDB. */
  mediaAvailable: boolean;
  isDemo: boolean;
}

interface Actions {
  setSettings: (s: Partial<Settings>) => void;
  importFiles: (files: File[], opts?: { demo?: boolean }) => Promise<void>;
  restore: () => Promise<void>;
  clearAll: () => Promise<void>;
  setRemember: (v: boolean) => Promise<void>;
}

export type AppState = Settings & DataState & Actions;

export const useApp = create<AppState>()(
  persist(
    (setState, getState) => ({
      theme: 'system',
      timeZone: null,
      range: { kind: 'all' },
      blur: false,
      remember: false,
      anonymizeWrapped: false,
      sidebarCollapsed: false,

      data: null,
      status: 'idle',
      progress: null,
      error: null,
      mediaAvailable: false,
      isDemo: false,

      setSettings: (s) => setState(s),

      async importFiles(files, opts) {
        setState({ status: 'importing', error: null, progress: { stage: 'Opening files…', done: 0, total: 1, fraction: 0 } });
        try {
          const api = getWorker();
          clearMediaCache();
          const inputs = files.map((f) => ({
            name: f.name,
            ...((f as File & { webkitRelativePath?: string }).webkitRelativePath
              ? { relativePath: (f as File & { webkitRelativePath: string }).webkitRelativePath }
              : {}),
            blob: f as Blob,
          }));
          let last = 0;
          const data = await api.importFiles(
            inputs,
            Comlink.proxy((p: Progress) => {
              const now = performance.now();
              if (now - last > 60 || p.fraction >= 1) {
                last = now;
                setState({ progress: p });
              }
            }),
          );
          setState({ data, status: 'ready', mediaAvailable: true, isDemo: !!opts?.demo, progress: null });
          navigator.vibrate?.([12, 60, 24]);
          if (getState().remember && !opts?.demo) await set(IDB_KEY, data);
        } catch (e) {
          console.error(e);
          setState({ status: 'error', error: e instanceof Error ? e.message : String(e), progress: null });
          navigator.vibrate?.([40, 50, 40]);
        }
      },

      async restore() {
        if (!getState().remember || getState().data) return;
        setState({ status: 'restoring' });
        try {
          const data = (await loadSavedDataset()) as ExportData | undefined;
          if (data?.schemaVersion === 1) setState({ data, status: 'ready', mediaAvailable: false });
          else setState({ status: 'idle' });
        } catch {
          setState({ status: 'idle' });
        }
      },

      async clearAll() {
        clearMediaCache();
        try {
          await getWorker().clear();
        } catch {
          /* ignore */
        }
        terminateWorker();
        await del(IDB_KEY).catch(() => undefined);
        await del(LEGACY_IDB_KEY).catch(() => undefined);
        setState({ data: null, status: 'idle', progress: null, error: null, mediaAvailable: false, isDemo: false, remember: false });
      },

      async setRemember(v) {
        setState({ remember: v });
        const { data, isDemo } = getState();
        if (v && data && !isDemo) await set(IDB_KEY, data);
        if (!v) await Promise.all([del(IDB_KEY), del(LEGACY_IDB_KEY)]).catch(() => undefined);
      },
    }),
    {
      name: SETTINGS_KEY,
      // Only settings are persisted to localStorage, never the dataset.
      partialize: (s) => ({
        theme: s.theme,
        timeZone: s.timeZone,
        range: s.range,
        blur: s.blur,
        remember: s.remember,
        anonymizeWrapped: s.anonymizeWrapped,
        sidebarCollapsed: s.sidebarCollapsed,
      }),
    },
  ),
);

export const useTimeZone = () => useApp((s) => s.timeZone) ?? browserTimeZone();
