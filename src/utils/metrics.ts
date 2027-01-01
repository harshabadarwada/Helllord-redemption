import type { Goal, Habit, Project, SpaceData, Transaction } from '../types/models';
import { addDays, getMonthKey, getYearFromKey, toDateKey } from './dates';

export interface CompletionPoint {
  dateKey: string;
  label: string;
  tasksDone: number;
  tasksTotal: number;
  habitsDone: number;
  habitsTotal: number;
  tasksPct: number | null;
  habitsPct: number | null;
  combinedPct: number | null;
  displayPct: number; // 0..100 for plotting
  hasActivity: boolean;
}

export interface CompletionSeries {
  points: CompletionPoint[];
  avgTasksPct: number | null;
  avgHabitsPct: number | null;
  avgCombinedPct: number | null;
  totalCompleted: number;
  totalLoggedDays: number;
  hasAnyData: boolean;
}

/**
 * Builds a strictly real completion trend series from tasks & habits.
 * Zero invented points — unlogged days sit cleanly at 0 without fake variance.
 */
export function buildCompletionSeries(
  space: SpaceData,
  range: '7d' | '30d' | '90d' | 'year',
  endDateKey: string = toDateKey()
): CompletionSeries {
  const activeHabits = space.habits.filter((h) => !h.archived);
  const habitSets = activeHabits.map((h) => new Set(h.completedDates));

  const taskMap = new Map<string, { total: number; done: number }>();
  for (const t of space.tasks) {
    const prev = taskMap.get(t.date) || { total: 0, done: 0 };
    prev.total += 1;
    if (t.completed) prev.done += 1;
    taskMap.set(t.date, prev);
  }

  const daysCount = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 364;
  const startKey = addDays(endDateKey, -(daysCount - 1));

  const daily: CompletionPoint[] = [];
  for (let i = 0; i < daysCount; i++) {
    const dKey = addDays(startKey, i);
    const tInfo = taskMap.get(dKey) || { total: 0, done: 0 };
    const hTotal = habitSets.length;
    let hDone = 0;
    for (const s of habitSets) {
      if (s.has(dKey)) hDone += 1;
    }

    const tasksPct = tInfo.total > 0 ? Math.round((tInfo.done / tInfo.total) * 100) : null;
    const habitsPct = hTotal > 0 ? Math.round((hDone / hTotal) * 100) : null;
    const denom = tInfo.total + hTotal;
    const numer = tInfo.done + hDone;
    const combinedPct = denom > 0 ? Math.round((numer / denom) * 100) : null;
    const hasActivity = tInfo.done > 0 || hDone > 0 || tInfo.total > 0;

    daily.push({
      dateKey: dKey,
      label: dKey.slice(5),
      tasksDone: tInfo.done,
      tasksTotal: tInfo.total,
      habitsDone: hDone,
      habitsTotal: hTotal,
      tasksPct,
      habitsPct,
      combinedPct,
      displayPct: combinedPct ?? 0,
      hasActivity,
    });
  }

  // Group into 52 clean weekly buckets for 'year' so SVG stays crisp on mobile
  let points: CompletionPoint[] = daily;
  if (range === 'year') {
    const weekly: CompletionPoint[] = [];
    for (let i = 0; i < daily.length; i += 7) {
      const slice = daily.slice(i, i + 7);
      const tDone = slice.reduce((a, b) => a + b.tasksDone, 0);
      const tTotal = slice.reduce((a, b) => a + b.tasksTotal, 0);
      const hDone = slice.reduce((a, b) => a + b.habitsDone, 0);
      const hTotal = slice.reduce((a, b) => a + b.habitsTotal, 0);
      const tPct = tTotal > 0 ? Math.round((tDone / tTotal) * 100) : null;
      const hPct = hTotal > 0 ? Math.round((hDone / hTotal) * 100) : null;
      const denom = tTotal + hTotal;
      const numer = tDone + hDone;
      const cPct = denom > 0 ? Math.round((numer / denom) * 100) : null;
      weekly.push({
        dateKey: slice[slice.length - 1].dateKey,
        label: `${slice[0].dateKey.slice(5)}`,
        tasksDone: tDone,
        tasksTotal: tTotal,
        habitsDone: hDone,
        habitsTotal: hTotal,
        tasksPct: tPct,
        habitsPct: hPct,
        combinedPct: cPct,
        displayPct: cPct ?? 0,
        hasActivity: tDone > 0 || hDone > 0 || tTotal > 0,
      });
    }
    points = weekly;
  }

  const tasksDays = daily.filter((p) => p.tasksPct !== null);
  const habitsDays = daily.filter((p) => p.habitsDone > 0);
  const activeLoggedDays = daily.filter((p) => p.tasksDone > 0 || p.habitsDone > 0);
  const totalCompleted = daily.reduce((a, b) => a + b.tasksDone + b.habitsDone, 0);
  const totalTasks = daily.reduce((a, b) => a + b.tasksTotal, 0);

  const avgTasksPct =
    tasksDays.length > 0
      ? Math.round(tasksDays.reduce((a, b) => a + (b.tasksPct ?? 0), 0) / tasksDays.length)
      : null;

  const avgHabitsPct =
    habitSets.length > 0 && (habitsDays.length > 0 || totalCompleted > 0)
      ? Math.round(daily.reduce((a, b) => a + (b.habitsPct ?? 0), 0) / daily.length)
      : null;

  const combinedCandidates = daily.filter((p) => p.tasksTotal > 0 || p.habitsDone > 0);
  const avgCombinedPct =
    combinedCandidates.length > 0
      ? Math.round(
          combinedCandidates.reduce((a, b) => a + (b.combinedPct ?? 0), 0) /
            combinedCandidates.length
        )
      : null;

  return {
    points,
    avgTasksPct,
    avgHabitsPct,
    avgCombinedPct,
    totalCompleted,
    totalLoggedDays: activeLoggedDays.length,
    hasAnyData: totalCompleted > 0 || totalTasks > 0,
  };
}

export function computeGoalProgress(goal: Goal): number {
  if (goal.status === 'completed') return 100;
  if (goal.milestones.length > 0) {
    const done = goal.milestones.filter((m) => m.completed).length;
    return Math.round((done / goal.milestones.length) * 100);
  }
  if (typeof goal.targetValue === 'number' && goal.targetValue > 0) {
    const current = goal.currentValue ?? 0;
    return Math.min(100, Math.max(0, Math.round((current / goal.targetValue) * 100)));
  }
  return Math.min(100, Math.max(0, goal.manualProgress ?? 0));
}

export function computeProjectProgress(project: Project): number {
  if (project.status === 'done') return 100;
  if (project.subtasks.length === 0) {
    if (project.status === 'active') return 25;
    if (project.status === 'planned') return 5;
    return 0;
  }
  const done = project.subtasks.filter((s) => s.completed).length;
  return Math.round((done / project.subtasks.length) * 100);
}

export function computeHabitStreaks(habit: Habit, todayKey: string = toDateKey()): {
  currentStreak: number;
  bestStreak: number;
  rate30: number;
  totalCompletions: number;
} {
  const uniqueSet = new Set(habit.completedDates);
  const totalCompletions = uniqueSet.size;
  if (totalCompletions === 0) {
    return { currentStreak: 0, bestStreak: 0, rate30: 0, totalCompletions: 0 };
  }

  // Current streak: allow today incomplete if yesterday is complete
  let cursor = uniqueSet.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let currentStreak = 0;
  while (uniqueSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Best streak across all logged dates
  const sorted = Array.from(uniqueSet).sort();
  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (addDays(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  // 30-day completion rate
  let hits30 = 0;
  for (let i = 0; i < 30; i++) {
    if (uniqueSet.has(addDays(todayKey, -i))) hits30 += 1;
  }
  const expected30 =
    habit.frequency === 'daily'
      ? 30
      : habit.frequency === 'weekdays'
      ? 22
      : Math.max(1, Math.round((habit.targetDaysPerWeek / 7) * 30));
  const rate30 = Math.min(100, Math.round((hits30 / expected30) * 100));

  return { currentStreak, bestStreak, rate30, totalCompletions };
}

export function computeFinanceSummary(transactions: Transaction[]) {
  let income = 0;
  let expense = 0;
  let savings = 0;
  const byCategory: Record<string, { income: number; expense: number; savings: number }> = {};

  for (const tx of transactions) {
    if (!byCategory[tx.category]) {
      byCategory[tx.category] = { income: 0, expense: 0, savings: 0 };
    }
    if (tx.type === 'income') {
      income += tx.amount;
      byCategory[tx.category].income += tx.amount;
    } else if (tx.type === 'expense') {
      expense += tx.amount;
      byCategory[tx.category].expense += tx.amount;
    } else {
      savings += tx.amount;
      byCategory[tx.category].savings += tx.amount;
    }
  }

  const net = income - expense;
  const savingsRate = income > 0 ? Math.round(((savings > 0 ? savings : net) / income) * 100) : 0;

  return { income, expense, savings, net, savingsRate, byCategory };
}

export function computeSpaceSnapshot(space: SpaceData, todayKey: string = toDateKey(), activeYear = 2027) {
  const monthKey = getMonthKey(todayKey);
  const todayTasks = space.tasks.filter((t) => t.date === todayKey);
  const todayDone = todayTasks.filter((t) => t.completed).length;

  const yearGoals = space.goals.filter((g) => g.year === activeYear && g.status !== 'paused');
  const avgGoalProgress =
    yearGoals.length > 0
      ? Math.round(yearGoals.reduce((acc, g) => acc + computeGoalProgress(g), 0) / yearGoals.length)
      : 0;

  const activeHabits = space.habits.filter((h) => !h.archived);
  const habitsDoneToday = activeHabits.filter((h) => h.completedDates.includes(todayKey)).length;
  const avgHabitRate =
    activeHabits.length > 0
      ? Math.round(activeHabits.reduce((acc, h) => acc + computeHabitStreaks(h, todayKey).rate30, 0) / activeHabits.length)
      : 0;

  const activeProjects = space.projects.filter((p) => p.status === 'active');
  const monthTransactions = space.transactions.filter((t) => getMonthKey(t.date) === monthKey);
  const monthFinance = computeFinanceSummary(monthTransactions);
  const yearTransactions = space.transactions.filter((t) => getYearFromKey(t.date) === activeYear);
  const yearFinance = computeFinanceSummary(yearTransactions);

  const upcomingDeadlines = space.projects
    .filter((p) => p.status !== 'done' && p.deadline && p.deadline >= todayKey)
    .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
    .slice(0, 3);

  return {
    todayTasksCount: todayTasks.length,
    todayTasksDone: todayDone,
    yearGoalsCount: yearGoals.length,
    yearGoalsCompleted: space.goals.filter((g) => g.year === activeYear && g.status === 'completed').length,
    avgGoalProgress,
    activeHabitsCount: activeHabits.length,
    habitsDoneToday,
    avgHabitRate,
    activeProjectsCount: activeProjects.length,
    totalProjectsCount: space.projects.length,
    monthFinance,
    yearFinance,
    upcomingDeadlines,
    reviewsCount: space.reviews.length,
    latestReview: [...space.reviews].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null,
  };
}
