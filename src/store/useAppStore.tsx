import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  AppState,
  CalendarEvent,
  Category,
  DailyBodyLog,
  DomainSpace,
  EndOfDayEntry,
  FinancialGoal,
  Goal,
  GoogleCalendarSettings,
  GrowthLog,
  Habit,
  LentEntry,
  LentPayment,
  Project,
  Review,
  RunLog,
  SlotOverride,
  SpaceData,
  Task,
  Transaction,
  WeeklySlot,
  WorkMode,
  WorkoutLog,
} from '../types/models';
import { createInitialState, MAX_REVIVES, uid } from './defaults';
import { getSeasonPalette } from '../utils/seasons';
import { hydrateFromIDB, loadState, saveState } from './storage';
import {
  deleteGoogleCalendarEvent,
  listGoogleCalendars,
  pullGoogleCalendarEvents,
  requestGoogleAccessToken,
  upsertGoogleCalendarEvent,
  upsertGoogleCalendarSlot,
  type GCalSummary,
} from '../utils/gcal';

export interface ToastItem {
  id: string;
  message: string;
  undo?: () => void;
}

interface StoreContextValue {
  state: AppState;
  toast: ToastItem | null;
  dismissToast: () => void;
  notify: (message: string, undo?: () => void) => void;

  // Helpers
  getSpaceData: (space: DomainSpace) => SpaceData;
  getAccentColor: (space: 'life' | DomainSpace) => string;

  // 3-Revive mechanic (max 3 across all of 2027)
  useRevive: (dateKey: string, reason: string) => boolean;

  // Mon-Fri constant worklife mode (office | wfh | leave) & End-of-Day 3 things covered
  getEffectiveWorkMode: (dateKey: string) => WorkMode | null;
  setWorkModeForDate: (dateKey: string, mode: WorkMode) => void;
  setDefaultWeekWorkMode: (dow: number, mode: WorkMode) => void;
  upsertEndOfDay: (entry: Omit<EndOfDayEntry, 'updatedAt'>) => void;

  // Google Calendar session state (in-memory OAuth token; zero backend!)
  gcalConnected: boolean;
  gcalSyncing: boolean;
  gcalCalendars: GCalSummary[];
  connectGoogleCalendar: () => Promise<void>;
  disconnectGoogleCalendar: () => void;
  syncGoogleCalendar: () => Promise<void>;
  updateGoogleSettings: (patch: Partial<GoogleCalendarSettings>) => void;

  // Settings & categories
  updateSettings: (patch: Partial<AppSettings>) => void;
  addCategory: (space: DomainSpace, label: string) => void;
  renameCategory: (space: DomainSpace, id: string, label: string) => void;
  deleteCategory: (space: DomainSpace, id: string) => void;
  addSkillTag: (space: DomainSpace, tag: string) => void;
  removeSkillTag: (space: DomainSpace, tag: string) => void;
  addWorkoutType: (label: string) => void;
  removeWorkoutType: (label: string) => void;
  addFinanceCategory: (space: DomainSpace, type: 'income' | 'expense' | 'savings', label: string) => void;
  removeFinanceCategory: (space: DomainSpace, type: 'income' | 'expense' | 'savings', label: string) => void;

  // Tasks
  addTask: (space: DomainSpace, data: Omit<Task, 'id' | 'space' | 'createdAt' | 'completed'>) => Task;
  updateTask: (space: DomainSpace, id: string, patch: Partial<Task>) => void;
  toggleTask: (space: DomainSpace, id: string) => void;
  deleteTask: (space: DomainSpace, id: string) => void;

  // Events
  addEvent: (space: DomainSpace, data: Omit<CalendarEvent, 'id' | 'space' | 'createdAt'>) => CalendarEvent;
  updateEvent: (space: DomainSpace, id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (space: DomainSpace, id: string) => void;

  // Weekly Fixed Slots & Day Overrides
  addWeeklySlot: (space: DomainSpace, data: Omit<WeeklySlot, 'id' | 'space' | 'createdAt' | 'updatedAt'>) => WeeklySlot;
  updateWeeklySlot: (space: DomainSpace, id: string, patch: Partial<WeeklySlot>) => void;
  deleteWeeklySlot: (space: DomainSpace, id: string) => void;
  upsertSlotOverride: (space: DomainSpace, override: Omit<SlotOverride, 'id'>) => void;
  clearSlotOverride: (space: DomainSpace, slotId: string, dateKey: string) => void;

  // Goals
  addGoal: (space: DomainSpace, data: Omit<Goal, 'id' | 'space' | 'createdAt'>) => Goal;
  updateGoal: (space: DomainSpace, id: string, patch: Partial<Goal>) => void;
  deleteGoal: (space: DomainSpace, id: string) => void;

  // Habits
  addHabit: (space: DomainSpace, data: Omit<Habit, 'id' | 'space' | 'createdAt' | 'completedDates'>) => Habit;
  updateHabit: (space: DomainSpace, id: string, patch: Partial<Habit>) => void;
  toggleHabitDate: (space: DomainSpace, id: string, dateKey: string) => void;
  logHabitProgress: (
    space: DomainSpace,
    id: string,
    dateKey: string,
    value: number,
    unit: string,
    note?: string
  ) => void;
  deleteHabit: (space: DomainSpace, id: string) => void;

  // Projects
  addProject: (space: DomainSpace, data: Omit<Project, 'id' | 'space' | 'createdAt' | 'updatedAt'>) => Project;
  updateProject: (space: DomainSpace, id: string, patch: Partial<Project>) => void;
  deleteProject: (space: DomainSpace, id: string) => void;

  // Finances
  addTransaction: (space: DomainSpace, data: Omit<Transaction, 'id' | 'space' | 'createdAt'>) => Transaction;
  updateTransaction: (space: DomainSpace, id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (space: DomainSpace, id: string) => void;
  addFinancialGoal: (space: DomainSpace, data: Omit<FinancialGoal, 'id' | 'space' | 'createdAt'>) => FinancialGoal;
  updateFinancialGoal: (space: DomainSpace, id: string, patch: Partial<FinancialGoal>) => void;
  deleteFinancialGoal: (space: DomainSpace, id: string) => void;

  // Money Lent / Borrowed (IOU tracker)
  addLentEntry: (space: DomainSpace, data: Omit<LentEntry, 'id' | 'space' | 'createdAt' | 'payments' | 'settled'>) => LentEntry;
  updateLentEntry: (space: DomainSpace, id: string, patch: Partial<LentEntry>) => void;
  recordLentPayment: (space: DomainSpace, id: string, payment: Omit<LentPayment, 'id'>, alsoLogToMoney?: boolean) => void;
  deleteLentEntry: (space: DomainSpace, id: string) => void;

  // Personal body & workouts
  upsertBodyLog: (log: Omit<DailyBodyLog, 'id'>) => void;
  deleteBodyLog: (dateKey: string) => void;
  addWorkout: (data: Omit<WorkoutLog, 'id' | 'createdAt'>) => WorkoutLog;
  updateWorkout: (id: string, patch: Partial<WorkoutLog>) => void;
  deleteWorkout: (id: string) => void;
  addRun: (data: Omit<RunLog, 'id' | 'createdAt'>) => RunLog;
  deleteRun: (id: string) => void;

  // Growth / Learning / Achievements logs
  addGrowthLog: (space: DomainSpace, data: Omit<GrowthLog, 'id' | 'space' | 'createdAt'>) => GrowthLog;
  updateGrowthLog: (space: DomainSpace, id: string, patch: Partial<GrowthLog>) => void;
  deleteGrowthLog: (space: DomainSpace, id: string) => void;

  // Reviews
  upsertReview: (space: DomainSpace, data: Omit<Review, 'id' | 'space' | 'createdAt' | 'updatedAt'>) => void;
  deleteReview: (space: DomainSpace, id: string) => void;

  // Backup / Reset
  replaceAllState: (next: AppState) => void;
  resetAllData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => loadState());
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimer = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  // Google Calendar OAuth token kept strictly in memory (never written to disk)
  const [gcalAuth, setGcalAuth] = useState<{ token: string; expiresAt: number } | null>(null);
  const [gcalSyncing, setGcalSyncing] = useState(false);
  const [gcalCalendars, setGcalCalendars] = useState<GCalSummary[]>([]);

  const gcalConnected = Boolean(gcalAuth && gcalAuth.expiresAt > Date.now() + 15000);

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const hasLS = Boolean(localStorage.getItem('redemption_2027_state_v1'));
    if (!hasLS) {
      hydrateFromIDB().then((idbState) => {
        if (idbState) setState(idbState);
      });
    }
  }, []);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const notify = useCallback((message: string, undo?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ id: uid('toast'), message, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 4500 : 2800);
  }, []);

  const mutateSpace = useCallback(
    (space: DomainSpace, updater: (prev: SpaceData) => SpaceData) => {
      setState((prev) => {
        if (space === 'work') {
          return { ...prev, work: updater(prev.work) };
        }
        return {
          ...prev,
          personal: {
            ...updater(prev.personal),
            bodyLogs: prev.personal.bodyLogs,
            workouts: prev.personal.workouts,
            runs: prev.personal.runs || [],
          },
        };
      });
    },
    []
  );

  const getSpaceData = useCallback(
    (space: DomainSpace): SpaceData => (space === 'work' ? state.work : state.personal),
    [state]
  );

  const getAccentColor = useCallback(
    (space: 'life' | DomainSpace) => {
      if (state.settings.theme === 'system') {
        const season = getSeasonPalette(state.settings.seasonMode);
        if (space === 'work') return season.workAccent;
        return season.accent;
      }
      if (state.settings.accentMode === 'mono') return '#F4F4F5';
      if (space === 'work') return '#9FB4CC';
      if (space === 'personal') return '#A9BCA9';
      return '#F4F4F5';
    },
    [state.settings.accentMode, state.settings.theme, state.settings.seasonMode]
  );

  const useRevive = useCallback(
    (dateKey: string, reason: string): boolean => {
      const current = stateRef.current.settings.revivesUsed || 0;
      if (current >= MAX_REVIVES) {
        notify('All 3 revives for 2027 are already spent.');
        return false;
      }
      const alreadyProtected = stateRef.current.settings.reviveHistory.some((r) => r.date === dateKey);
      if (alreadyProtected) {
        notify(`${dateKey} is already protected by a revive.`);
        return false;
      }

      const reviveEntry = {
        id: uid('rev'),
        date: dateKey,
        reason: reason.trim() || 'Protected streak',
        usedAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          revivesUsed: Math.min(MAX_REVIVES, (prev.settings.revivesUsed || 0) + 1),
          reviveHistory: [reviveEntry, ...prev.settings.reviveHistory],
        },
        work: {
          ...prev.work,
          habits: prev.work.habits.map((h) =>
            h.completedDates.includes(dateKey)
              ? h
              : { ...h, completedDates: [...h.completedDates, dateKey].sort() }
          ),
        },
        personal: {
          ...prev.personal,
          habits: prev.personal.habits.map((h) =>
            h.completedDates.includes(dateKey)
              ? h
              : { ...h, completedDates: [...h.completedDates, dateKey].sort() }
          ),
        },
      }));

      const left = MAX_REVIVES - (current + 1);
      notify(`[ SYSTEM ] Revive used for ${dateKey}. ${left} of ${MAX_REVIVES} left.`);
      return true;
    },
    [notify]
  );

  const getEffectiveWorkMode = useCallback(
    (dateKey: string): WorkMode | null => {
      const override = stateRef.current.workModeLogs[dateKey];
      if (override) return override;
      const [y, m, d] = dateKey.split('-').map(Number);
      const dow = new Date(y, (m || 1) - 1, d || 1, 12).getDay();
      if (dow >= 1 && dow <= 5) {
        return stateRef.current.settings.defaultWeekWorkMode?.[dow] || 'office';
      }
      return null;
    },
    []
  );

  const setWorkModeForDate = useCallback(
    (dateKey: string, mode: WorkMode) => {
      setState((prev) => ({
        ...prev,
        workModeLogs: { ...prev.workModeLogs, [dateKey]: mode },
      }));
      const label = mode === 'office' ? 'In Office' : mode === 'wfh' ? 'WFH' : 'Leave';
      notify(`Work mode set to ${label}`);
    },
    [notify]
  );

  const setDefaultWeekWorkMode = useCallback((dow: number, mode: WorkMode) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        defaultWeekWorkMode: { ...prev.settings.defaultWeekWorkMode, [dow]: mode },
      },
    }));
  }, []);

  const upsertEndOfDay = useCallback(
    (entry: Omit<EndOfDayEntry, 'updatedAt'>) => {
      setState((prev) => ({
        ...prev,
        endOfDayLogs: {
          ...prev.endOfDayLogs,
          [entry.date]: { ...entry, updatedAt: new Date().toISOString() },
        },
      }));
      const filled = entry.things.filter((t) => t.trim().length > 0).length;
      notify(filled === 3 ? '[ SYSTEM ] +30 XP · Day closed cleanly!' : 'End-of-day diary saved');
    },
    [notify]
  );

  // Settings
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const updateGoogleSettings = useCallback((patch: Partial<GoogleCalendarSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        googleCalendar: { ...prev.settings.googleCalendar, ...patch },
      },
    }));
  }, []);

  // Google Calendar Connect / Sync
  const runFullSyncWithToken = useCallback(
    async (token: string) => {
      setGcalSyncing(true);
      try {
        const snapshot = stateRef.current;
        const gc = snapshot.settings.googleCalendar;
        let pushedCount = 0;
        let pulledCount = 0;

        for (const sp of ['work', 'personal'] as DomainSpace[]) {
          const calId = sp === 'work' ? gc.workCalendarId || 'primary' : gc.personalCalendarId || 'primary';
          const spData = sp === 'work' ? snapshot.work : snapshot.personal;

          // Push local weekly slots
          for (const slot of spData.weeklySlots) {
            if (!slot.enabled) continue;
            const res = await upsertGoogleCalendarSlot(token, calId, slot);
            pushedCount += 1;
            mutateSpace(sp, (prev) => ({
              ...prev,
              weeklySlots: prev.weeklySlots.map((s) =>
                s.id === slot.id
                  ? { ...s, googleEventId: res.googleEventId, googleCalendarId: res.calendarId, syncedAt: new Date().toISOString() }
                  : s
              ),
            }));
          }

          // Push local one-off events (skip pulled gcal events)
          for (const ev of spData.events) {
            if (ev.source === 'gcal') continue;
            const res = await upsertGoogleCalendarEvent(token, calId, ev);
            pushedCount += 1;
            mutateSpace(sp, (prev) => ({
              ...prev,
              events: prev.events.map((e) =>
                e.id === ev.id
                  ? { ...e, googleEventId: res.googleEventId, googleCalendarId: res.calendarId, syncedAt: new Date().toISOString() }
                  : e
              ),
            }));
          }
        }

        // Pull upcoming events if enabled (avoid duplicating when both spaces use same calendarId)
        if (gc.pullEnabled) {
          const targets: Array<{ space: DomainSpace; calId: string }> = [
            { space: 'work', calId: gc.workCalendarId || 'primary' },
          ];
          if ((gc.personalCalendarId || 'primary') !== (gc.workCalendarId || 'primary')) {
            targets.push({ space: 'personal', calId: gc.personalCalendarId || 'primary' });
          }

          for (const target of targets) {
            const defaultCat = snapshot.settings.categories[target.space][0]?.id || '';
            const remote = await pullGoogleCalendarEvents(token, target.calId, target.space, defaultCat);

            mutateSpace(target.space, (prev) => {
              const knownIds = new Set(
                [...prev.events, ...prev.weeklySlots].map((i) => i.googleEventId).filter(Boolean)
              );
              const existingLocalGCal = prev.events.filter((e) => e.source === 'gcal');
              const existingRemoteMap = new Map(existingLocalGCal.map((e) => [e.googleEventId, e]));
              const keptLocal = prev.events.filter((e) => e.source !== 'gcal');

              const nextPulled: CalendarEvent[] = [];
              for (const r of remote) {
                // Skip events originally pushed from Redemption so they never double-render
                const isOwnLocal = keptLocal.some((k) => k.googleEventId === r.googleEventId);
                const isOwnSlot = prev.weeklySlots.some(
                  (s) => s.googleEventId && r.googleEventId?.startsWith(s.googleEventId)
                );
                if (isOwnLocal || isOwnSlot) continue;

                const prevItem = r.googleEventId ? existingRemoteMap.get(r.googleEventId) : undefined;
                if (!prevItem && !knownIds.has(r.googleEventId)) pulledCount += 1;
                nextPulled.push({
                  ...r,
                  id: prevItem?.id || uid('gcal'),
                  createdAt: prevItem?.createdAt || new Date().toISOString(),
                });
              }

              return { ...prev, events: [...keptLocal, ...nextPulled] };
            });
          }
        }

        updateGoogleSettings({ lastSyncedAt: new Date().toISOString() });
        notify(`Synced with Google Calendar (${pushedCount} pushed, ${pulledCount} new)`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Google Calendar sync failed');
      } finally {
        setGcalSyncing(false);
      }
    },
    [mutateSpace, notify, updateGoogleSettings]
  );

  const connectGoogleCalendar = useCallback(async () => {
    const clientId = stateRef.current.settings.googleCalendar.clientId.trim();
    if (!clientId) {
      notify('Enter your Google OAuth Client ID in Settings first');
      return;
    }
    try {
      const auth = await requestGoogleAccessToken(clientId, 'consent');
      setGcalAuth(auth);
      const cals = await listGoogleCalendars(auth.token);
      setGcalCalendars(cals);
      notify('Connected to Google Calendar');
      await runFullSyncWithToken(auth.token);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not connect Google Calendar');
    }
  }, [notify, runFullSyncWithToken]);

  const disconnectGoogleCalendar = useCallback(() => {
    setGcalAuth(null);
    setGcalCalendars([]);
    notify('Google Calendar disconnected');
  }, [notify]);

  const syncGoogleCalendar = useCallback(async () => {
    if (!gcalAuth || gcalAuth.expiresAt <= Date.now() + 15000) {
      await connectGoogleCalendar();
      return;
    }
    await runFullSyncWithToken(gcalAuth.token);
  }, [gcalAuth, connectGoogleCalendar, runFullSyncWithToken]);

  const autoPushEvent = useCallback(
    (space: DomainSpace, event: CalendarEvent) => {
      if (!gcalAuth || gcalAuth.expiresAt <= Date.now() + 15000) return;
      if (!stateRef.current.settings.googleCalendar.autoSync) return;
      if (event.source === 'gcal') return;
      const gc = stateRef.current.settings.googleCalendar;
      const calId = space === 'work' ? gc.workCalendarId || 'primary' : gc.personalCalendarId || 'primary';
      upsertGoogleCalendarEvent(gcalAuth.token, calId, event)
        .then((res) => {
          mutateSpace(space, (prev) => ({
            ...prev,
            events: prev.events.map((e) =>
              e.id === event.id
                ? { ...e, googleEventId: res.googleEventId, googleCalendarId: res.calendarId, syncedAt: new Date().toISOString() }
                : e
            ),
          }));
        })
        .catch(() => {});
    },
    [gcalAuth, mutateSpace]
  );

  const autoPushSlot = useCallback(
    (space: DomainSpace, slot: WeeklySlot) => {
      if (!gcalAuth || gcalAuth.expiresAt <= Date.now() + 15000) return;
      if (!stateRef.current.settings.googleCalendar.autoSync) return;
      if (!slot.enabled) return;
      const gc = stateRef.current.settings.googleCalendar;
      const calId = space === 'work' ? gc.workCalendarId || 'primary' : gc.personalCalendarId || 'primary';
      upsertGoogleCalendarSlot(gcalAuth.token, calId, slot)
        .then((res) => {
          mutateSpace(space, (prev) => ({
            ...prev,
            weeklySlots: prev.weeklySlots.map((s) =>
              s.id === slot.id
                ? { ...s, googleEventId: res.googleEventId, googleCalendarId: res.calendarId, syncedAt: new Date().toISOString() }
                : s
            ),
          }));
        })
        .catch(() => {});
    },
    [gcalAuth, mutateSpace]
  );

  const addCategory = useCallback((space: DomainSpace, label: string) => {
    const clean = label.trim();
    if (!clean) return;
    const cat: Category = { id: uid(space === 'work' ? 'w' : 'p'), label: clean };
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        categories: {
          ...prev.settings.categories,
          [space]: [...prev.settings.categories[space], cat],
        },
      },
    }));
  }, []);

  const renameCategory = useCallback((space: DomainSpace, id: string, label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        categories: {
          ...prev.settings.categories,
          [space]: prev.settings.categories[space].map((c) => (c.id === id ? { ...c, label: clean } : c)),
        },
      },
    }));
  }, []);

  const deleteCategory = useCallback((space: DomainSpace, id: string) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        categories: {
          ...prev.settings.categories,
          [space]: prev.settings.categories[space].filter((c) => c.id !== id),
        },
      },
    }));
  }, []);

  const addSkillTag = useCallback((space: DomainSpace, tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    setState((prev) => {
      const existing = prev.settings.skillTags[space];
      if (existing.some((t) => t.toLowerCase() === clean.toLowerCase())) return prev;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          skillTags: { ...prev.settings.skillTags, [space]: [...existing, clean] },
        },
      };
    });
  }, []);

  const removeSkillTag = useCallback((space: DomainSpace, tag: string) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        skillTags: {
          ...prev.settings.skillTags,
          [space]: prev.settings.skillTags[space].filter((t) => t !== tag),
        },
      },
    }));
  }, []);

  const addWorkoutType = useCallback((label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setState((prev) => {
      if (prev.settings.workoutTypes.some((t) => t.toLowerCase() === clean.toLowerCase())) return prev;
      return {
        ...prev,
        settings: { ...prev.settings, workoutTypes: [...prev.settings.workoutTypes, clean] },
      };
    });
  }, []);

  const removeWorkoutType = useCallback((label: string) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        workoutTypes: prev.settings.workoutTypes.filter((t) => t !== label),
      },
    }));
  }, []);

  const addFinanceCategory = useCallback(
    (space: DomainSpace, type: 'income' | 'expense' | 'savings', label: string) => {
      const clean = label.trim();
      if (!clean) return;
      setState((prev) => {
        if (space === 'work') {
          if (type === 'savings') return prev;
          const list = prev.settings.financeCategories.work[type];
          if (list.includes(clean)) return prev;
          return {
            ...prev,
            settings: {
              ...prev.settings,
              financeCategories: {
                ...prev.settings.financeCategories,
                work: { ...prev.settings.financeCategories.work, [type]: [...list, clean] },
              },
            },
          };
        }
        const list = prev.settings.financeCategories.personal[type];
        if (list.includes(clean)) return prev;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            financeCategories: {
              ...prev.settings.financeCategories,
              personal: { ...prev.settings.financeCategories.personal, [type]: [...list, clean] },
            },
          },
        };
      });
    },
    []
  );

  const removeFinanceCategory = useCallback(
    (space: DomainSpace, type: 'income' | 'expense' | 'savings', label: string) => {
      setState((prev) => {
        if (space === 'work') {
          if (type === 'savings') return prev;
          return {
            ...prev,
            settings: {
              ...prev.settings,
              financeCategories: {
                ...prev.settings.financeCategories,
                work: {
                  ...prev.settings.financeCategories.work,
                  [type]: prev.settings.financeCategories.work[type].filter((c) => c !== label),
                },
              },
            },
          };
        }
        return {
          ...prev,
          settings: {
            ...prev.settings,
            financeCategories: {
              ...prev.settings.financeCategories,
              personal: {
                ...prev.settings.financeCategories.personal,
                [type]: prev.settings.financeCategories.personal[type].filter((c) => c !== label),
              },
            },
          },
        };
      });
    },
    []
  );

  // Tasks
  const addTask = useCallback(
    (space: DomainSpace, data: Omit<Task, 'id' | 'space' | 'createdAt' | 'completed'>) => {
      const task: Task = {
        ...data,
        id: uid('task'),
        space,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      mutateSpace(space, (prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
      return task;
    },
    [mutateSpace]
  );

  const updateTask = useCallback(
    (space: DomainSpace, id: string, patch: Partial<Task>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [mutateSpace]
  );

  const toggleTask = useCallback(
    (space: DomainSpace, id: string) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                completed: !t.completed,
                completedAt: !t.completed ? new Date().toISOString() : undefined,
              }
            : t
        ),
      }));
    },
    [mutateSpace]
  );

  const deleteTask = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.tasks : state.personal.tasks).find((t) => t.id === id);
      mutateSpace(space, (prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      if (existing) {
        notify('Task removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, tasks: [existing, ...prev.tasks] }));
        });
      }
    },
    [mutateSpace, notify, state]
  );

  // Events
  const addEvent = useCallback(
    (space: DomainSpace, data: Omit<CalendarEvent, 'id' | 'space' | 'createdAt'>) => {
      const ev: CalendarEvent = {
        ...data,
        source: data.source || 'local',
        id: uid('evt'),
        space,
        createdAt: new Date().toISOString(),
      };
      mutateSpace(space, (prev) => ({ ...prev, events: [...prev.events, ev] }));
      autoPushEvent(space, ev);
      return ev;
    },
    [mutateSpace, autoPushEvent]
  );

  const updateEvent = useCallback(
    (space: DomainSpace, id: string, patch: Partial<CalendarEvent>) => {
      let updated: CalendarEvent | null = null;
      mutateSpace(space, (prev) => ({
        ...prev,
        events: prev.events.map((e) => {
          if (e.id !== id) return e;
          updated = { ...e, ...patch };
          return updated;
        }),
      }));
      if (updated) autoPushEvent(space, updated);
    },
    [mutateSpace, autoPushEvent]
  );

  const deleteEvent = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.events : state.personal.events).find((e) => e.id === id);
      mutateSpace(space, (prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
      if (existing?.googleEventId && gcalAuth && gcalAuth.expiresAt > Date.now() + 15000 && existing.source !== 'gcal') {
        deleteGoogleCalendarEvent(gcalAuth.token, existing.googleCalendarId || 'primary', existing.googleEventId);
      }
      if (existing) {
        notify('Event removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, events: [...prev.events, existing] }));
        });
      }
    },
    [mutateSpace, notify, state, gcalAuth]
  );

  // Weekly Fixed Slots & Day Overrides
  const addWeeklySlot = useCallback(
    (space: DomainSpace, data: Omit<WeeklySlot, 'id' | 'space' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const slot: WeeklySlot = {
        ...data,
        id: uid('slot'),
        space,
        createdAt: now,
        updatedAt: now,
      };
      mutateSpace(space, (prev) => ({ ...prev, weeklySlots: [...prev.weeklySlots, slot] }));
      autoPushSlot(space, slot);
      return slot;
    },
    [mutateSpace, autoPushSlot]
  );

  const updateWeeklySlot = useCallback(
    (space: DomainSpace, id: string, patch: Partial<WeeklySlot>) => {
      let updated: WeeklySlot | null = null;
      mutateSpace(space, (prev) => ({
        ...prev,
        weeklySlots: prev.weeklySlots.map((s) => {
          if (s.id !== id) return s;
          updated = { ...s, ...patch, updatedAt: new Date().toISOString() };
          return updated;
        }),
      }));
      if (updated) autoPushSlot(space, updated);
    },
    [mutateSpace, autoPushSlot]
  );

  const deleteWeeklySlot = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.weeklySlots : state.personal.weeklySlots).find((s) => s.id === id);
      mutateSpace(space, (prev) => ({
        ...prev,
        weeklySlots: prev.weeklySlots.filter((s) => s.id !== id),
        slotOverrides: prev.slotOverrides.filter((o) => o.slotId !== id),
      }));
      if (existing?.googleEventId && gcalAuth && gcalAuth.expiresAt > Date.now() + 15000) {
        deleteGoogleCalendarEvent(gcalAuth.token, existing.googleCalendarId || 'primary', existing.googleEventId);
      }
      if (existing) {
        notify('Weekly slot removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, weeklySlots: [...prev.weeklySlots, existing] }));
        });
      }
    },
    [mutateSpace, notify, state, gcalAuth]
  );

  const upsertSlotOverride = useCallback(
    (space: DomainSpace, override: Omit<SlotOverride, 'id'>) => {
      mutateSpace(space, (prev) => {
        const exists = prev.slotOverrides.find(
          (o) => o.slotId === override.slotId && o.date === override.date
        );
        const nextOverrides = exists
          ? prev.slotOverrides.map((o) => (o.id === exists.id ? { ...o, ...override } : o))
          : [...prev.slotOverrides, { ...override, id: uid('ov') }];
        return { ...prev, slotOverrides: nextOverrides };
      });
    },
    [mutateSpace]
  );

  const clearSlotOverride = useCallback(
    (space: DomainSpace, slotId: string, dateKey: string) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        slotOverrides: prev.slotOverrides.filter((o) => !(o.slotId === slotId && o.date === dateKey)),
      }));
    },
    [mutateSpace]
  );

  // Goals
  const addGoal = useCallback(
    (space: DomainSpace, data: Omit<Goal, 'id' | 'space' | 'createdAt'>) => {
      const goal: Goal = { ...data, id: uid('goal'), space, createdAt: new Date().toISOString() };
      mutateSpace(space, (prev) => ({ ...prev, goals: [goal, ...prev.goals] }));
      return goal;
    },
    [mutateSpace]
  );

  const updateGoal = useCallback(
    (space: DomainSpace, id: string, patch: Partial<Goal>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
      }));
    },
    [mutateSpace]
  );

  const deleteGoal = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.goals : state.personal.goals).find((g) => g.id === id);
      mutateSpace(space, (prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      if (existing) {
        notify('Goal removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, goals: [existing, ...prev.goals] }));
        });
      }
    },
    [mutateSpace, notify, state]
  );

  // Habits
  const addHabit = useCallback(
    (space: DomainSpace, data: Omit<Habit, 'id' | 'space' | 'createdAt' | 'completedDates'>) => {
      const habit: Habit = {
        ...data,
        id: uid('hab'),
        space,
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      mutateSpace(space, (prev) => ({ ...prev, habits: [...prev.habits, habit] }));
      return habit;
    },
    [mutateSpace]
  );

  const updateHabit = useCallback(
    (space: DomainSpace, id: string, patch: Partial<Habit>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)),
      }));
    },
    [mutateSpace]
  );

  const toggleHabitDate = useCallback(
    (space: DomainSpace, id: string, dateKey: string) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== id) return h;
          const exists = h.completedDates.includes(dateKey);
          const nextDates = exists
            ? h.completedDates.filter((d) => d !== dateKey)
            : [...h.completedDates, dateKey].sort();
          return { ...h, completedDates: nextDates };
        }),
      }));
    },
    [mutateSpace]
  );

  const logHabitProgress = useCallback(
    (space: DomainSpace, id: string, dateKey: string, value: number, unit: string, note?: string) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== id) return h;
          const nextDates = h.completedDates.includes(dateKey)
            ? h.completedDates
            : [...h.completedDates, dateKey].sort();
          return {
            ...h,
            unit: h.unit || unit,
            completedDates: nextDates,
            logsByDate: {
              ...h.logsByDate,
              [dateKey]: {
                value,
                unit,
                note: note?.trim() || undefined,
                loggedAt: new Date().toISOString(),
              },
            },
          };
        }),
      }));
    },
    [mutateSpace]
  );

  const deleteHabit = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.habits : state.personal.habits).find((h) => h.id === id);
      mutateSpace(space, (prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
      if (existing) {
        notify('Habit removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, habits: [...prev.habits, existing] }));
        });
      }
    },
    [mutateSpace, notify, state]
  );

  // Projects
  const addProject = useCallback(
    (space: DomainSpace, data: Omit<Project, 'id' | 'space' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const project: Project = { ...data, id: uid('prj'), space, createdAt: now, updatedAt: now };
      mutateSpace(space, (prev) => ({ ...prev, projects: [project, ...prev.projects] }));
      return project;
    },
    [mutateSpace]
  );

  const updateProject = useCallback(
    (space: DomainSpace, id: string, patch: Partial<Project>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
        ),
      }));
    },
    [mutateSpace]
  );

  const deleteProject = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.projects : state.personal.projects).find((p) => p.id === id);
      mutateSpace(space, (prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== id) }));
      if (existing) {
        notify('Project removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, projects: [existing, ...prev.projects] }));
        });
      }
    },
    [mutateSpace, notify, state]
  );

  // Finances
  const addTransaction = useCallback(
    (space: DomainSpace, data: Omit<Transaction, 'id' | 'space' | 'createdAt'>) => {
      const tx: Transaction = { ...data, id: uid('tx'), space, createdAt: new Date().toISOString() };
      mutateSpace(space, (prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
      return tx;
    },
    [mutateSpace]
  );

  const updateTransaction = useCallback(
    (space: DomainSpace, id: string, patch: Partial<Transaction>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
    },
    [mutateSpace]
  );

  const deleteTransaction = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.transactions : state.personal.transactions).find((t) => t.id === id);
      mutateSpace(space, (prev) => ({ ...prev, transactions: prev.transactions.filter((t) => t.id !== id) }));
      if (existing) {
        notify('Entry removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, transactions: [existing, ...prev.transactions] }));
        });
      }
    },
    [mutateSpace, notify, state]
  );

  const addFinancialGoal = useCallback(
    (space: DomainSpace, data: Omit<FinancialGoal, 'id' | 'space' | 'createdAt'>) => {
      const fg: FinancialGoal = { ...data, id: uid('fg'), space, createdAt: new Date().toISOString() };
      mutateSpace(space, (prev) => ({ ...prev, financialGoals: [fg, ...prev.financialGoals] }));
      return fg;
    },
    [mutateSpace]
  );

  const updateFinancialGoal = useCallback(
    (space: DomainSpace, id: string, patch: Partial<FinancialGoal>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        financialGoals: prev.financialGoals.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
    },
    [mutateSpace]
  );

  const deleteFinancialGoal = useCallback(
    (space: DomainSpace, id: string) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        financialGoals: prev.financialGoals.filter((f) => f.id !== id),
      }));
      notify('Financial goal removed');
    },
    [mutateSpace, notify]
  );

  // Money Lent / Borrowed (IOU tracker)
  const addLentEntry = useCallback(
    (space: DomainSpace, data: Omit<LentEntry, 'id' | 'space' | 'createdAt' | 'payments' | 'settled'>) => {
      const entry: LentEntry = {
        ...data,
        id: uid('lent'),
        space,
        payments: [],
        settled: false,
        createdAt: new Date().toISOString(),
      };
      mutateSpace(space, (prev) => ({ ...prev, lentEntries: [entry, ...prev.lentEntries] }));
      return entry;
    },
    [mutateSpace]
  );

  const updateLentEntry = useCallback(
    (space: DomainSpace, id: string, patch: Partial<LentEntry>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        lentEntries: prev.lentEntries.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }));
    },
    [mutateSpace]
  );

  const recordLentPayment = useCallback(
    (space: DomainSpace, id: string, payment: Omit<LentPayment, 'id'>, alsoLogToMoney = true) => {
      const list = space === 'work' ? stateRef.current.work.lentEntries : stateRef.current.personal.lentEntries;
      const target = list.find((l) => l.id === id);
      if (!target) return;

      const payObj: LentPayment = { ...payment, id: uid('pay') };
      const nextPayments = [...target.payments, payObj];
      const paidTotal = nextPayments.reduce((s, p) => s + p.amount, 0);
      const isNowSettled = paidTotal >= target.amount - 0.001;

      mutateSpace(space, (prev) => ({
        ...prev,
        lentEntries: prev.lentEntries.map((l) =>
          l.id === id
            ? {
                ...l,
                payments: nextPayments,
                settled: isNowSettled,
                settledAt: isNowSettled ? new Date().toISOString() : undefined,
              }
            : l
        ),
      }));

      if (alsoLogToMoney && payment.amount > 0) {
        const tx: Transaction = {
          id: uid('tx'),
          space,
          type: target.direction === 'lent' ? 'income' : 'expense',
          amount: payment.amount,
          category: target.direction === 'lent' ? 'Refund' : 'Other',
          date: payment.date,
          note:
            target.direction === 'lent'
              ? `Repaid by ${target.person}${payment.note ? ` · ${payment.note}` : ''}`
              : `Paid back ${target.person}${payment.note ? ` · ${payment.note}` : ''}`,
          createdAt: new Date().toISOString(),
        };
        mutateSpace(space, (prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
      }
      notify(isNowSettled ? `${target.person} fully settled` : `Payment logged for ${target.person}`);
    },
    [mutateSpace, notify]
  );

  const deleteLentEntry = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? stateRef.current.work.lentEntries : stateRef.current.personal.lentEntries).find(
        (l) => l.id === id
      );
      mutateSpace(space, (prev) => ({ ...prev, lentEntries: prev.lentEntries.filter((l) => l.id !== id) }));
      if (existing) {
        notify('Entry removed', () => {
          mutateSpace(space, (prev) => ({ ...prev, lentEntries: [existing, ...prev.lentEntries] }));
        });
      }
    },
    [mutateSpace, notify]
  );

  // Personal body logs & workouts
  const upsertBodyLog = useCallback((log: Omit<DailyBodyLog, 'id'>) => {
    setState((prev) => {
      const exists = prev.personal.bodyLogs.find((b) => b.date === log.date);
      const nextLogs = exists
        ? prev.personal.bodyLogs.map((b) => (b.date === log.date ? { ...b, ...log } : b))
        : [{ ...log, id: uid('body') }, ...prev.personal.bodyLogs];
      return {
        ...prev,
        personal: { ...prev.personal, bodyLogs: nextLogs.sort((a, b) => b.date.localeCompare(a.date)) },
      };
    });
  }, []);

  const deleteBodyLog = useCallback((dateKey: string) => {
    setState((prev) => ({
      ...prev,
      personal: { ...prev.personal, bodyLogs: prev.personal.bodyLogs.filter((b) => b.date !== dateKey) },
    }));
  }, []);

  const addWorkout = useCallback((data: Omit<WorkoutLog, 'id' | 'createdAt'>) => {
    const computedVol =
      data.totalVolume ??
      (data.exercises || []).reduce(
        (sum, ex) => sum + ex.sets.reduce((s2, set) => s2 + set.weight * set.reps, 0),
        0
      );
    const workout: WorkoutLog = {
      ...data,
      totalVolume: computedVol > 0 ? Math.round(computedVol) : undefined,
      id: uid('wkt'),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        workouts: [workout, ...prev.personal.workouts].sort((a, b) => b.date.localeCompare(a.date)),
      },
    }));
    return workout;
  }, []);

  const addRun = useCallback((data: Omit<RunLog, 'id' | 'createdAt'>) => {
    const run: RunLog = { ...data, id: uid('run'), createdAt: new Date().toISOString() };
    setState((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        runs: [run, ...(prev.personal.runs || [])].sort((a, b) => b.date.localeCompare(a.date)),
      },
    }));
    return run;
  }, []);

  const deleteRun = useCallback(
    (id: string) => {
      const existing = (stateRef.current.personal.runs || []).find((r) => r.id === id);
      setState((prev) => ({
        ...prev,
        personal: {
          ...prev.personal,
          runs: (prev.personal.runs || []).filter((r) => r.id !== id),
        },
      }));
      if (existing) {
        notify('Run removed', () => {
          setState((prev) => ({
            ...prev,
            personal: {
              ...prev.personal,
              runs: [existing, ...(prev.personal.runs || [])].sort((a, b) => b.date.localeCompare(a.date)),
            },
          }));
        });
      }
    },
    [notify]
  );

  const updateWorkout = useCallback((id: string, patch: Partial<WorkoutLog>) => {
    setState((prev) => ({
      ...prev,
      personal: {
        ...prev.personal,
        workouts: prev.personal.workouts.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      },
    }));
  }, []);

  const deleteWorkout = useCallback(
    (id: string) => {
      const existing = state.personal.workouts.find((w) => w.id === id);
      setState((prev) => ({
        ...prev,
        personal: { ...prev.personal, workouts: prev.personal.workouts.filter((w) => w.id !== id) },
      }));
      if (existing) {
        notify('Workout removed', () => {
          setState((prev) => ({
            ...prev,
            personal: {
              ...prev.personal,
              workouts: [existing, ...prev.personal.workouts].sort((a, b) => b.date.localeCompare(a.date)),
            },
          }));
        });
      }
    },
    [notify, state.personal.workouts]
  );

  // Growth / learning / achievements
  const addGrowthLog = useCallback(
    (space: DomainSpace, data: Omit<GrowthLog, 'id' | 'space' | 'createdAt'>) => {
      const entry: GrowthLog = { ...data, id: uid('log'), space, createdAt: new Date().toISOString() };
      mutateSpace(space, (prev) => ({
        ...prev,
        growthLogs: [entry, ...prev.growthLogs].sort((a, b) => b.date.localeCompare(a.date)),
      }));
      return entry;
    },
    [mutateSpace]
  );

  const updateGrowthLog = useCallback(
    (space: DomainSpace, id: string, patch: Partial<GrowthLog>) => {
      mutateSpace(space, (prev) => ({
        ...prev,
        growthLogs: prev.growthLogs.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }));
    },
    [mutateSpace]
  );

  const deleteGrowthLog = useCallback(
    (space: DomainSpace, id: string) => {
      const existing = (space === 'work' ? state.work.growthLogs : state.personal.growthLogs).find((l) => l.id === id);
      mutateSpace(space, (prev) => ({ ...prev, growthLogs: prev.growthLogs.filter((l) => l.id !== id) }));
      if (existing) {
        notify('Log removed', () => {
          mutateSpace(space, (prev) => ({
            ...prev,
            growthLogs: [existing, ...prev.growthLogs].sort((a, b) => b.date.localeCompare(a.date)),
          }));
        });
      }
    },
    [mutateSpace, notify, state]
  );

  // Reviews
  const upsertReview = useCallback(
    (space: DomainSpace, data: Omit<Review, 'id' | 'space' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      mutateSpace(space, (prev) => {
        const existing = prev.reviews.find((r) => r.period === data.period && r.periodKey === data.periodKey);
        if (existing) {
          return {
            ...prev,
            reviews: prev.reviews.map((r) => (r.id === existing.id ? { ...r, ...data, updatedAt: now } : r)),
          };
        }
        return {
          ...prev,
          reviews: [{ ...data, id: uid('rev'), space, createdAt: now, updatedAt: now }, ...prev.reviews],
        };
      });
      notify('Review saved');
    },
    [mutateSpace, notify]
  );

  const deleteReview = useCallback(
    (space: DomainSpace, id: string) => {
      mutateSpace(space, (prev) => ({ ...prev, reviews: prev.reviews.filter((r) => r.id !== id) }));
      notify('Review deleted');
    },
    [mutateSpace, notify]
  );

  const replaceAllState = useCallback(
    (next: AppState) => {
      setState(next);
      notify('Backup restored');
    },
    [notify]
  );

  const resetAllData = useCallback(() => {
    setState(createInitialState());
    notify('All data cleared');
  }, [notify]);

  const value = useMemo<StoreContextValue>(
    () => ({
      state,
      toast,
      dismissToast,
      notify,
      getSpaceData,
      getAccentColor,
      useRevive,
      getEffectiveWorkMode,
      setWorkModeForDate,
      setDefaultWeekWorkMode,
      upsertEndOfDay,
      gcalConnected,
      gcalSyncing,
      gcalCalendars,
      connectGoogleCalendar,
      disconnectGoogleCalendar,
      syncGoogleCalendar,
      updateGoogleSettings,
      updateSettings,
      addCategory,
      renameCategory,
      deleteCategory,
      addSkillTag,
      removeSkillTag,
      addWorkoutType,
      removeWorkoutType,
      addFinanceCategory,
      removeFinanceCategory,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      addEvent,
      updateEvent,
      deleteEvent,
      addWeeklySlot,
      updateWeeklySlot,
      deleteWeeklySlot,
      upsertSlotOverride,
      clearSlotOverride,
      addGoal,
      updateGoal,
      deleteGoal,
      addHabit,
      updateHabit,
      toggleHabitDate,
      logHabitProgress,
      deleteHabit,
      addProject,
      updateProject,
      deleteProject,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addFinancialGoal,
      updateFinancialGoal,
      deleteFinancialGoal,
      addLentEntry,
      updateLentEntry,
      recordLentPayment,
      deleteLentEntry,
      upsertBodyLog,
      deleteBodyLog,
      addWorkout,
      updateWorkout,
      deleteWorkout,
      addRun,
      deleteRun,
      addGrowthLog,
      updateGrowthLog,
      deleteGrowthLog,
      upsertReview,
      deleteReview,
      replaceAllState,
      resetAllData,
    }),
    [
      state,
      toast,
      dismissToast,
      notify,
      getSpaceData,
      getAccentColor,
      useRevive,
      getEffectiveWorkMode,
      setWorkModeForDate,
      setDefaultWeekWorkMode,
      upsertEndOfDay,
      gcalConnected,
      gcalSyncing,
      gcalCalendars,
      connectGoogleCalendar,
      disconnectGoogleCalendar,
      syncGoogleCalendar,
      updateGoogleSettings,
      updateSettings,
      addCategory,
      renameCategory,
      deleteCategory,
      addSkillTag,
      removeSkillTag,
      addWorkoutType,
      removeWorkoutType,
      addFinanceCategory,
      removeFinanceCategory,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      addEvent,
      updateEvent,
      deleteEvent,
      addWeeklySlot,
      updateWeeklySlot,
      deleteWeeklySlot,
      upsertSlotOverride,
      clearSlotOverride,
      addGoal,
      updateGoal,
      deleteGoal,
      addHabit,
      updateHabit,
      toggleHabitDate,
      logHabitProgress,
      deleteHabit,
      addProject,
      updateProject,
      deleteProject,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addFinancialGoal,
      updateFinancialGoal,
      deleteFinancialGoal,
      addLentEntry,
      updateLentEntry,
      recordLentPayment,
      deleteLentEntry,
      upsertBodyLog,
      deleteBodyLog,
      addWorkout,
      updateWorkout,
      deleteWorkout,
      addRun,
      deleteRun,
      addGrowthLog,
      updateGrowthLog,
      deleteGrowthLog,
      upsertReview,
      deleteReview,
      replaceAllState,
      resetAllData,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useAppStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
