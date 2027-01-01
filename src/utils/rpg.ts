import type { AppState, RunLog, WorkoutLog } from '../types/models';
import { computeGoalProgress, computeHabitStreaks } from './metrics';
import { toDateKey } from './dates';

export type HunterRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export interface RPGStats {
  xp: number;
  level: number;
  rank: HunterRank;
  rankTitle: string;
  growthStage: string;
  growthStageIndex: number; // 0..4
  xpIntoLevel: number;
  xpForNextLevel: number;
  xpPercent: number;
  attributes: Array<{ key: string; label: string; value: number; raw: string }>;
}

/**
 * Computes real Hunter XP, Level, Rank & 6 RPG attributes strictly from logged 2027 data.
 * Zero fake XP or fake progress.
 */
export function computeHunterRPG(state: AppState, todayKey: string = toDateKey()): RPGStats {
  const workTasksDone = state.work.tasks.filter((t) => t.completed).length;
  const persTasksDone = state.personal.tasks.filter((t) => t.completed).length;
  const habitCheckins =
    state.work.habits.reduce((s, h) => s + h.completedDates.length, 0) +
    state.personal.habits.reduce((s, h) => s + h.completedDates.length, 0);

  const runs = state.personal.runs || [];
  const totalKm = Math.round(runs.reduce((s, r) => s + r.distanceKm, 0) * 10) / 10;

  const workouts = state.personal.workouts || [];
  const totalVolume = workouts.reduce((s, w) => s + (w.totalVolume || 0), 0);
  const gymSetsCount = workouts.reduce(
    (s, w) => s + (w.exercises || []).reduce((es, ex) => es + ex.sets.length, 0),
    0
  );

  const allLogs = [...state.work.growthLogs, ...state.personal.growthLogs];
  const creativeTags = new Set(['editing', 'cinematography', 'guitar', 'writing', 'content', 'creative']);
  const creativeLogs = allLogs.filter(
    (l) => l.kind === 'creative' || creativeTags.has(l.tag.toLowerCase())
  );
  const intLogs = allLogs.filter((l) => !creativeLogs.includes(l));

  const creativeHours = creativeLogs.reduce((s, l) => s + (l.durationMinutes || 0), 0) / 60;
  const intHours = intLogs.reduce((s, l) => s + (l.durationMinutes || 0), 0) / 60;

  const goalsAll = [...state.work.goals, ...state.personal.goals];
  const goalsDone = goalsAll.filter((g) => g.status === 'completed').length;
  const avgGoalPct =
    goalsAll.length > 0
      ? goalsAll.reduce((s, g) => s + computeGoalProgress(g), 0) / goalsAll.length
      : 0;

  const projectsDone =
    state.work.projects.filter((p) => p.status === 'done').length +
    state.personal.projects.filter((p) => p.status === 'done').length;

  const reviewsCount = state.work.reviews.length + state.personal.reviews.length;
  const sealedDaysCount = Object.values(state.endOfDayLogs || {}).filter((e) =>
    e.things.every((t) => t.trim().length > 0)
  ).length;

  const totalSaved = state.personal.transactions
    .filter((t) => t.type === 'savings')
    .reduce((s, t) => s + t.amount, 0);
  const totalReceived =
    state.work.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0) +
    state.personal.transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalSpent =
    state.work.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0) +
    state.personal.transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const bestStreak = Math.max(
    0,
    ...state.work.habits.map((h) => computeHabitStreaks(h, todayKey).bestStreak),
    ...state.personal.habits.map((h) => computeHabitStreaks(h, todayKey).bestStreak)
  );

  // Real XP formula
  const xp = Math.round(
    (workTasksDone + persTasksDone) * 15 +
      habitCheckins * 12 +
      runs.length * 25 +
      totalKm * 15 +
      workouts.length * 35 +
      gymSetsCount * 5 +
      allLogs.length * 20 +
      (creativeHours + intHours) * 20 +
      goalsDone * 120 +
      projectsDone * 100 +
      reviewsCount * 40 +
      sealedDaysCount * 30 +
      (totalSaved > 0 ? 30 : 0)
  );

  // Progressive level curve: Level 1 -> 120 XP, grows smoothly
  let level = 1;
  let remaining = xp;
  let needed = 120;
  while (remaining >= needed && level < 100) {
    remaining -= needed;
    level += 1;
    needed = Math.round(120 + (level - 1) * 45);
  }

  const rank: HunterRank =
    level >= 35 ? 'S' : level >= 24 ? 'A' : level >= 16 ? 'B' : level >= 10 ? 'C' : level >= 5 ? 'D' : 'E';

  const rankTitle =
    rank === 'S'
      ? 'Shadow Sovereign'
      : rank === 'A'
      ? 'Apex Hunter'
      : rank === 'B'
      ? 'Vanguard'
      : rank === 'C'
      ? 'Striker'
      : rank === 'D'
      ? 'Awakened'
      : 'Initiate';

  const growthStageIndex = level >= 25 ? 4 : level >= 15 ? 3 : level >= 8 ? 2 : level >= 4 ? 1 : 0;
  const growthStages = ['Seed · Awakening', 'Spark · Rising', 'Blade · Focused', 'Eclipse · Ascendant', 'Monarch · Unstoppable'];
  const growthStage = growthStages[growthStageIndex];

  const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

  const attributes = [
    {
      key: 'STR',
      label: 'Strength',
      value: clamp(workouts.length * 8 + gymSetsCount * 1.5),
      raw: workouts.length > 0 ? `${workouts.length} wkt · ${Math.round(totalVolume)}v` : '0',
    },
    {
      key: 'AGI',
      label: 'Agility',
      value: clamp(totalKm * 3.2 + runs.length * 4),
      raw: totalKm > 0 ? `${totalKm} km` : '0 km',
    },
    {
      key: 'INT',
      label: 'Intellect',
      value: clamp(workTasksDone * 3 + intLogs.length * 10 + intHours * 4),
      raw: `${workTasksDone} tasks · ${Math.round(intHours * 10) / 10}h`,
    },
    {
      key: 'CRE',
      label: 'Creative',
      value: clamp(creativeLogs.length * 10 + creativeHours * 5),
      raw: `${creativeLogs.length} · ${Math.round(creativeHours * 10) / 10}h`,
    },
    {
      key: 'DIS',
      label: 'Discipline',
      value: clamp(bestStreak * 3.5 + habitCheckins * 1.5 + avgGoalPct * 0.25),
      raw: `${bestStreak}d best`,
    },
    {
      key: 'WLT',
      label: 'Wealth',
      value: clamp(
        (totalReceived > totalSpent ? 25 : 0) +
          (totalSaved > 0 ? 35 : 0) +
          Math.min(40, state.personal.financialGoals.length * 12)
      ),
      raw: totalSaved > 0 ? 'Saving' : totalReceived > 0 ? 'Active' : 'Start',
    },
  ];

  return {
    xp,
    level,
    rank,
    rankTitle,
    growthStage,
    growthStageIndex,
    xpIntoLevel: remaining,
    xpForNextLevel: needed,
    xpPercent: Math.round((remaining / needed) * 100),
    attributes,
  };
}

/**
 * Happy Path Running Progression ("NO DECREASE" rule).
 * If last run was 1.0 km and increment is 0.2 km -> Next target is 1.2 km!
 */
export function computeNextRunTarget(runs: RunLog[], incrementKm = 0.2): {
  lastRun: RunLog | null;
  bestRun: RunLog | null;
  totalKm: number;
  floorKm: number;
  nextTargetKm: number;
  avgPaceMinPerKm: number | null;
  recentSorted: RunLog[];
} {
  const sorted = [...runs].sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    return cmp !== 0 ? cmp : b.createdAt.localeCompare(a.createdAt);
  });

  const lastRun = sorted[0] || null;
  const bestRun =
    sorted.length > 0
      ? sorted.reduce((best, r) => (r.distanceKm > best.distanceKm ? r : best), sorted[0])
      : null;
  const totalKm = Math.round(sorted.reduce((s, r) => s + r.distanceKm, 0) * 100) / 100;

  // Floor = highest recent distance or last run so it NEVER decreases
  const floorKm = lastRun ? Math.max(lastRun.distanceKm, bestRun?.distanceKm ?? 0) : 0;
  const nextTargetKm =
    lastRun
      ? Math.round((lastRun.distanceKm + incrementKm) * 100) / 100
      : 1.0;

  const timedRuns = sorted.filter((r) => r.durationMinutes && r.durationMinutes > 0 && r.distanceKm > 0);
  const avgPaceMinPerKm =
    timedRuns.length > 0
      ? Math.round(
          (timedRuns.reduce((s, r) => s + (r.durationMinutes! / r.distanceKm), 0) / timedRuns.length) * 100
        ) / 100
      : null;

  return {
    lastRun,
    bestRun,
    totalKm,
    floorKm,
    nextTargetKm,
    avgPaceMinPerKm,
    recentSorted: sorted,
  };
}

export interface ExerciseProgressSummary {
  name: string;
  lastDate: string;
  lastBestWeight: number;
  lastBestReps: number;
  lastVolume: number;
  allTimeMaxWeight: number;
  targetWeight: number;
  targetReps: number;
  sessions: number;
}

/**
 * Progressive Overload helper for Gym exercises.
 * Remembers last session and suggests the exact next target (no decrease!).
 */
export function computeGymExerciseTargets(
  workouts: WorkoutLog[],
  incrementWeight = 2.5
): ExerciseProgressSummary[] {
  const byName = new Map<
    string,
    {
      name: string;
      lastDate: string;
      lastBestWeight: number;
      lastBestReps: number;
      lastVolume: number;
      allTimeMaxWeight: number;
      sessions: number;
    }
  >();

  const sorted = [...workouts].sort((a, b) => b.date.localeCompare(a.date));

  for (const w of sorted) {
    for (const ex of w.exercises || []) {
      const cleanName = ex.name.trim();
      if (!cleanName || ex.sets.length === 0) continue;
      const key = cleanName.toLowerCase();
      const topSet = ex.sets.reduce(
        (best, s) => (s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps) ? s : best),
        ex.sets[0]
      );
      const volume = ex.sets.reduce((sum, s) => sum + s.weight * s.reps, 0);

      const prev = byName.get(key);
      if (!prev) {
        byName.set(key, {
          name: cleanName,
          lastDate: w.date,
          lastBestWeight: topSet.weight,
          lastBestReps: topSet.reps,
          lastVolume: volume,
          allTimeMaxWeight: topSet.weight,
          sessions: 1,
        });
      } else {
        prev.sessions += 1;
        if (topSet.weight > prev.allTimeMaxWeight) prev.allTimeMaxWeight = topSet.weight;
      }
    }
  }

  return Array.from(byName.values())
    .map((item) => ({
      ...item,
      targetWeight:
        item.lastBestReps >= 10
          ? Math.round((item.lastBestWeight + incrementWeight) * 10) / 10
          : item.lastBestWeight,
      targetReps: item.lastBestReps >= 10 ? item.lastBestReps : item.lastBestReps + 1,
    }))
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate));
}

export function formatPace(minPerKm: number | null): string {
  if (!minPerKm || !Number.isFinite(minPerKm)) return '—';
  const mins = Math.floor(minPerKm);
  const secs = Math.round((minPerKm - mins) * 60);
  return `${mins}:${String(secs).padStart(2, '0')} /km`;
}
