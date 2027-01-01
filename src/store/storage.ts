import type { AppState } from '../types/models';
import { createInitialState, SCHEMA_VERSION } from './defaults';

const STORAGE_KEY = 'redemption_2027_state_v1';
const IDB_NAME = 'redemption_2027_db';
const IDB_STORE = 'kv';
const IDB_KEY = 'state';

function mergeWithDefaults(raw: Partial<AppState> | null | undefined): AppState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;

  return {
    version: SCHEMA_VERSION,
    settings: {
      ...base.settings,
      ...raw.settings,
      theme: !raw.settings?.theme || raw.settings.theme === 'espresso' ? 'system' : raw.settings.theme,
      seasonMode: raw.settings?.seasonMode ?? base.settings.seasonMode,
      runIncrementKm:
        typeof raw.settings?.runIncrementKm === 'number' && raw.settings.runIncrementKm > 0
          ? raw.settings.runIncrementKm
          : base.settings.runIncrementKm,
      gymIncrementWeight:
        typeof raw.settings?.gymIncrementWeight === 'number' && raw.settings.gymIncrementWeight > 0
          ? raw.settings.gymIncrementWeight
          : base.settings.gymIncrementWeight,
      quoteReminderEnabled: Boolean(raw.settings?.quoteReminderEnabled),
      quoteReminderTime: raw.settings?.quoteReminderTime || base.settings.quoteReminderTime,
      revivesUsed: Math.min(3, Math.max(0, Number(raw.settings?.revivesUsed) || 0)),
      reviveHistory: Array.isArray(raw.settings?.reviveHistory) ? raw.settings.reviveHistory : [],
      defaultWeekWorkMode: {
        ...base.settings.defaultWeekWorkMode,
        ...raw.settings?.defaultWeekWorkMode,
      },
      googleCalendar: {
        ...base.settings.googleCalendar,
        ...raw.settings?.googleCalendar,
      },
      categories: {
        work: Array.isArray(raw.settings?.categories?.work)
          ? raw.settings.categories.work
          : base.settings.categories.work,
        personal: Array.isArray(raw.settings?.categories?.personal)
          ? raw.settings.categories.personal
          : base.settings.categories.personal,
      },
      financeCategories: {
        work: {
          income: Array.isArray(raw.settings?.financeCategories?.work?.income)
            ? raw.settings.financeCategories.work.income
            : base.settings.financeCategories.work.income,
          expense: Array.isArray(raw.settings?.financeCategories?.work?.expense)
            ? raw.settings.financeCategories.work.expense
            : base.settings.financeCategories.work.expense,
        },
        personal: {
          income: Array.isArray(raw.settings?.financeCategories?.personal?.income)
            ? raw.settings.financeCategories.personal.income
            : base.settings.financeCategories.personal.income,
          expense: Array.isArray(raw.settings?.financeCategories?.personal?.expense)
            ? raw.settings.financeCategories.personal.expense
            : base.settings.financeCategories.personal.expense,
          savings: Array.isArray(raw.settings?.financeCategories?.personal?.savings)
            ? raw.settings.financeCategories.personal.savings
            : base.settings.financeCategories.personal.savings,
        },
      },
      skillTags: {
        work: Array.isArray(raw.settings?.skillTags?.work)
          ? raw.settings.skillTags.work
          : base.settings.skillTags.work,
        personal: (() => {
          if (!Array.isArray(raw.settings?.skillTags?.personal)) {
            return base.settings.skillTags.personal;
          }
          const list = [...raw.settings.skillTags.personal];
          // Upgrade untouched legacy default smoothly so Editing & Cinematography appear immediately
          const isLegacyDefault =
            list.length === 4 && ['Guitar', 'Cybersecurity', 'Reading', 'Writing'].every((t) => list.includes(t));
          return isLegacyDefault ? base.settings.skillTags.personal : list;
        })(),
      },
      workoutTypes: (() => {
        if (!Array.isArray(raw.settings?.workoutTypes)) return base.settings.workoutTypes;
        const list = [...raw.settings.workoutTypes];
        const isLegacyDefault =
          list.length === 6 && list[0] === 'Strength' && list[1] === 'Hypertrophy' && list.includes('Running');
        return isLegacyDefault ? base.settings.workoutTypes : list;
      })(),
    },
    work: {
      ...base.work,
      ...raw.work,
      tasks: Array.isArray(raw.work?.tasks) ? raw.work.tasks : [],
      events: Array.isArray(raw.work?.events) ? raw.work.events : [],
      weeklySlots: Array.isArray(raw.work?.weeklySlots) ? raw.work.weeklySlots : [],
      slotOverrides: Array.isArray(raw.work?.slotOverrides) ? raw.work.slotOverrides : [],
      goals: Array.isArray(raw.work?.goals) ? raw.work.goals : [],
      habits: Array.isArray(raw.work?.habits) ? raw.work.habits : [],
      projects: Array.isArray(raw.work?.projects) ? raw.work.projects : [],
      transactions: Array.isArray(raw.work?.transactions) ? raw.work.transactions : [],
      financialGoals: Array.isArray(raw.work?.financialGoals) ? raw.work.financialGoals : [],
      lentEntries: Array.isArray(raw.work?.lentEntries) ? raw.work.lentEntries : [],
      growthLogs: Array.isArray(raw.work?.growthLogs) ? raw.work.growthLogs : [],
      reviews: Array.isArray(raw.work?.reviews) ? raw.work.reviews : [],
    },
    personal: {
      ...base.personal,
      ...raw.personal,
      tasks: Array.isArray(raw.personal?.tasks) ? raw.personal.tasks : [],
      events: Array.isArray(raw.personal?.events) ? raw.personal.events : [],
      weeklySlots: Array.isArray(raw.personal?.weeklySlots) ? raw.personal.weeklySlots : [],
      slotOverrides: Array.isArray(raw.personal?.slotOverrides) ? raw.personal.slotOverrides : [],
      goals: Array.isArray(raw.personal?.goals) ? raw.personal.goals : [],
      habits: Array.isArray(raw.personal?.habits) ? raw.personal.habits : [],
      projects: Array.isArray(raw.personal?.projects) ? raw.personal.projects : [],
      transactions: Array.isArray(raw.personal?.transactions) ? raw.personal.transactions : [],
      financialGoals: Array.isArray(raw.personal?.financialGoals) ? raw.personal.financialGoals : [],
      lentEntries: Array.isArray(raw.personal?.lentEntries) ? raw.personal.lentEntries : [],
      growthLogs: Array.isArray(raw.personal?.growthLogs) ? raw.personal.growthLogs : [],
      reviews: Array.isArray(raw.personal?.reviews) ? raw.personal.reviews : [],
      bodyLogs: Array.isArray(raw.personal?.bodyLogs) ? raw.personal.bodyLogs : [],
      workouts: Array.isArray(raw.personal?.workouts) ? raw.personal.workouts : [],
      runs: Array.isArray(raw.personal?.runs) ? raw.personal.runs : [],
    },
    workModeLogs: raw.workModeLogs && typeof raw.workModeLogs === 'object' ? raw.workModeLogs : {},
    endOfDayLogs: raw.endOfDayLogs && typeof raw.endOfDayLogs === 'object' ? raw.endOfDayLogs : {},
  };
}

export function loadState(): AppState {
  try {
    const serialized = localStorage.getItem(STORAGE_KEY);
    if (!serialized) return createInitialState();
    const parsed = JSON.parse(serialized) as Partial<AppState>;
    return mergeWithDefaults(parsed);
  } catch {
    return createInitialState();
  }
}

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveState(state: AppState): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Fallback silently; IndexedDB mirror below handles larger datasets
  }
  const db = await openIDB();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(state, IDB_KEY);
  } catch {
    // Ignore IDB errors in restricted private browsing
  }
}

export async function hydrateFromIDB(): Promise<AppState | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        if (req.result) resolve(mergeWithDefaults(req.result as Partial<AppState>));
        else resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function validateImportedState(jsonText: string): { ok: true; state: AppState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup file must contain a JSON object.' };
    }
    if (!parsed.work && !parsed.personal && !parsed.settings) {
      return { ok: false, error: 'This file does not look like a Redemption backup.' };
    }
    return { ok: true, state: mergeWithDefaults(parsed as Partial<AppState>) };
  } catch {
    return { ok: false, error: 'Invalid JSON file. Could not parse backup.' };
  }
}

export function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
