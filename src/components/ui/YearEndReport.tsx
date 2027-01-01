import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import type { ViewSpace } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { downloadFile } from '../../store/storage';
import { formatCurrency, getYearFromKey, toDateKey } from '../../utils/dates';
import { computeFinanceSummary, computeGoalProgress, computeHabitStreaks } from '../../utils/metrics';
import { getLentRemaining } from '../finance/LentTrackerSection';

interface YearEndReportProps {
  space: ViewSpace;
  year?: number;
}

export const YearEndReport: React.FC<YearEndReportProps> = ({ space, year }) => {
  const { state, notify } = useAppStore();
  const targetYear = year ?? state.settings.activeYear;
  const currency = state.settings.currency;
  const todayKey = toDateKey();

  const report = useMemo(() => {
    const spaces = space === 'life' ? (['work', 'personal'] as const) : ([space] as const);

    let tasksTotal = 0;
    let tasksDone = 0;
    let goalsTotal = 0;
    let goalsDone = 0;
    let goalProgressSum = 0;
    let projectsTotal = 0;
    let projectsDone = 0;
    let lentPending = 0;
    let lentSettled = 0;
    let reviewCount = 0;

    const txAll = [];
    const habitRows: Array<{ space: string; name: string; checkins: number; bestStreak: number; currentStreak: number }> = [];
    const skillMap = new Map<string, { sessions: number; minutes: number }>();

    for (const sp of spaces) {
      const sd = sp === 'work' ? state.work : state.personal;
      const yTasks = sd.tasks.filter((t) => getYearFromKey(t.date) === targetYear);
      tasksTotal += yTasks.length;
      tasksDone += yTasks.filter((t) => t.completed).length;

      const yGoals = sd.goals.filter((g) => g.year === targetYear);
      goalsTotal += yGoals.length;
      goalsDone += yGoals.filter((g) => g.status === 'completed').length;
      goalProgressSum += yGoals.reduce((a, g) => a + computeGoalProgress(g), 0);

      projectsTotal += sd.projects.length;
      projectsDone += sd.projects.filter((p) => p.status === 'done').length;

      for (const tx of sd.transactions) {
        if (getYearFromKey(tx.date) === targetYear) txAll.push(tx);
      }

      for (const h of sd.habits) {
        const yChecks = h.completedDates.filter((d) => getYearFromKey(d) === targetYear);
        const st = computeHabitStreaks(h, todayKey);
        habitRows.push({
          space: sp,
          name: h.name,
          checkins: yChecks.length,
          bestStreak: st.bestStreak,
          currentStreak: st.currentStreak,
        });
      }

      for (const log of sd.growthLogs) {
        if (getYearFromKey(log.date) !== targetYear) continue;
        const prev = skillMap.get(log.tag) || { sessions: 0, minutes: 0 };
        prev.sessions += 1;
        prev.minutes += log.durationMinutes || 0;
        skillMap.set(log.tag, prev);
      }

      for (const l of sd.lentEntries) {
        if (l.direction !== 'lent') continue;
        if (l.settled) lentSettled += l.amount;
        else lentPending += getLentRemaining(l);
      }

      reviewCount += sd.reviews.filter((r) => r.periodKey.startsWith(String(targetYear))).length;
    }

    const fin = computeFinanceSummary(txAll);

    // Personal workouts & health stats
    const includePersonal = space === 'life' || space === 'personal';
    const yWorkouts = includePersonal
      ? state.personal.workouts.filter((w) => getYearFromKey(w.date) === targetYear)
      : [];
    const workoutByType = new Map<string, { count: number; minutes: number }>();
    let totalWorkoutMinutes = 0;
    for (const w of yWorkouts) {
      totalWorkoutMinutes += w.durationMinutes || 0;
      const prev = workoutByType.get(w.type) || { count: 0, minutes: 0 };
      prev.count += 1;
      prev.minutes += w.durationMinutes || 0;
      workoutByType.set(w.type, prev);
    }

    const yBody = includePersonal
      ? state.personal.bodyLogs.filter((b) => getYearFromKey(b.date) === targetYear)
      : [];
    const yRuns = includePersonal
      ? (state.personal.runs || []).filter((r) => getYearFromKey(r.date) === targetYear)
      : [];
    const runKm = Math.round(yRuns.reduce((s, r) => s + r.distanceKm, 0) * 100) / 100;
    const sealedDays = Object.values(state.endOfDayLogs || {}).filter(
      (e) => getYearFromKey(e.date) === targetYear && e.things.every((t) => t.trim().length > 0)
    ).length;
    const sleepVals = yBody.map((b) => b.sleepHours).filter((v): v is number => typeof v === 'number');
    const calVals = yBody.map((b) => b.calories).filter((v): v is number => typeof v === 'number');
    const protVals = yBody.map((b) => b.proteinGrams).filter((v): v is number => typeof v === 'number');
    const avg = (arr: number[]) =>
      arr.length > 0 ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null;

    const latestWeight = yBody.find((b) => typeof b.weight === 'number')?.weight ?? null;

    return {
      tasksTotal,
      tasksDone,
      taskRate: tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0,
      goalsTotal,
      goalsDone,
      avgGoalProgress: goalsTotal > 0 ? Math.round(goalProgressSum / goalsTotal) : 0,
      projectsTotal,
      projectsDone,
      fin,
      lentPending,
      lentSettled,
      reviewCount,
      habitRows: habitRows.sort((a, b) => b.checkins - a.checkins),
      totalHabitCheckins: habitRows.reduce((a, b) => a + b.checkins, 0),
      skillBreakdown: Array.from(skillMap.entries()).sort((a, b) => b[1].minutes - a[1].minutes || b[1].sessions - a[1].sessions),
      workoutCount: yWorkouts.length,
      workoutHours: Math.round((totalWorkoutMinutes / 60) * 10) / 10,
      runCount: yRuns.length,
      runKm,
      sealedDays,
      workoutByType: Array.from(workoutByType.entries()).sort((a, b) => b[1].count - a[1].count),
      avgSleep: avg(sleepVals),
      avgCalories: avg(calVals),
      avgProtein: avg(protVals),
      latestWeight,
    };
  }, [space, state, targetYear, todayKey]);

  const exportMarkdown = () => {
    const scopeTitle = space === 'life' ? 'Combined (Work + Personal)' : space === 'work' ? 'Work' : 'Personal';
    const lines: string[] = [
      `# ${state.settings.appName || 'Redemption'} — ${targetYear} Year-End Report (${scopeTitle})`,
      `Generated on ${todayKey}`,
      '',
      '## Execution',
      `- Tasks completed: ${report.tasksDone} / ${report.tasksTotal} (${report.taskRate}%)`,
      `- Habit check-ins: ${report.totalHabitCheckins}`,
      `- Goals completed: ${report.goalsDone} / ${report.goalsTotal} (avg ${report.avgGoalProgress}%)`,
      `- Projects done: ${report.projectsDone} / ${report.projectsTotal}`,
      `- Reviews written: ${report.reviewCount}`,
      '',
      '## Money',
      `- Received: ${formatCurrency(report.fin.income, currency)}`,
      `- Spent: ${formatCurrency(report.fin.expense, currency)}`,
      `- Net: ${formatCurrency(report.fin.net, currency)}`,
      `- Saved: ${formatCurrency(report.fin.savings, currency)}`,
      `- Lent pending (to get back): ${formatCurrency(report.lentPending, currency)}`,
      `- Lent settled: ${formatCurrency(report.lentSettled, currency)}`,
    ];

    if (report.habitRows.length > 0) {
      lines.push('', '## Habits');
      for (const h of report.habitRows) {
        lines.push(`- ${h.name} (${h.space}): ${h.checkins} check-ins · best streak ${h.bestStreak}d`);
      }
    }

    if (report.workoutCount > 0 || report.avgSleep !== null) {
      lines.push('', '## Fitness, Running, Gym & Health');
      lines.push(`- Workouts logged: ${report.workoutCount} (${report.workoutHours}h total)`);
      for (const [type, info] of report.workoutByType) {
        lines.push(`  - ${type}: ${info.count} sessions (${Math.round((info.minutes / 60) * 10) / 10}h)`);
      }
      if (report.avgSleep !== null) lines.push(`- Avg sleep: ${report.avgSleep}h`);
      if (report.avgProtein !== null) lines.push(`- Avg protein: ${report.avgProtein}g`);
      if (report.avgCalories !== null) lines.push(`- Avg calories: ${report.avgCalories} kcal`);
      if (report.latestWeight !== null) lines.push(`- Latest weight: ${report.latestWeight} ${state.settings.weightUnit}`);
    }

    if (report.skillBreakdown.length > 0) {
      lines.push('', '## Skills, Creative & Life Logs');
      for (const [tag, info] of report.skillBreakdown) {
        lines.push(`- ${tag}: ${info.sessions} entries · ${Math.round((info.minutes / 60) * 10) / 10}h`);
      }
    }

    downloadFile(`redemption-${targetYear}-${space}-report.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
    notify(`${targetYear} report downloaded`);
  };

  const exportFullBackup = () => {
    downloadFile(
      `redemption-${targetYear}-full-backup-${todayKey}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    notify('Full JSON backup saved');
  };

  return (
    <section className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            {targetYear} Year-End Data Report · {space === 'life' ? 'All Life' : space}
          </h2>
          <p className="mt-1 text-[13px] text-[#71717A]">
            Every real habit, workout, creative hour, goal, and rupee logged in {targetYear}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportMarkdown} className="btn-ghost px-3 py-1.5 text-[12px] text-[#F4F4F5]">
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
          <button type="button" onClick={exportFullBackup} className="btn-primary px-3 py-1.5 text-[12px]">
            <Download className="h-3.5 w-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Tasks done" value={`${report.tasksDone}/${report.tasksTotal}`} />
        <Metric label="Habit check-ins" value={String(report.totalHabitCheckins)} />
        <Metric label="Goals done" value={`${report.goalsDone}/${report.goalsTotal}`} />
        <Metric label="Projects done" value={`${report.projectsDone}/${report.projectsTotal}`} />
      </div>

      {/* Money summary */}
      <div className="hairline-t grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4">
        <Metric label="Received" value={formatCurrency(report.fin.income, currency)} />
        <Metric label="Spent" value={formatCurrency(report.fin.expense, currency)} />
        <Metric label="Net" value={formatCurrency(report.fin.net, currency)} />
        <Metric label="Lent pending" value={formatCurrency(report.lentPending, currency)} />
      </div>

      {/* Personal Workouts & Health */}
      {(space === 'life' || space === 'personal') && (
        <div className="hairline-t space-y-2.5 pt-4">
          <div className="text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Gym, Running &amp; Health
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Workouts" value={`${report.workoutCount} (${report.workoutHours}h)`} />
            <Metric label="Running" value={`${report.runCount} (${report.runKm} km)`} />
            <Metric label="Diary sealed (3/3)" value={String(report.sealedDays)} />
            <Metric
              label="Latest weight"
              value={report.latestWeight !== null ? `${report.latestWeight} ${state.settings.weightUnit}` : '—'}
            />
          </div>
          {report.workoutByType.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {report.workoutByType.map(([type, info]) => (
                <span
                  key={type}
                  className="tabular rounded-full border border-white/[0.08] bg-[#17171B] px-3 py-1 text-[11.5px] text-[#D4D4D8]"
                >
                  {type}: {info.count} ({Math.round((info.minutes / 60) * 10) / 10}h)
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Skills & Creative (Editing, Cinematography, Guitar, Cybersecurity, etc.) */}
      {report.skillBreakdown.length > 0 && (
        <div className="hairline-t space-y-2 pt-4">
          <div className="text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Skills, Creative &amp; Life Hours
          </div>
          <div className="flex flex-wrap gap-2">
            {report.skillBreakdown.map(([tag, info]) => (
              <span
                key={tag}
                className="tabular rounded-full border border-white/[0.08] bg-[#17171B] px-3 py-1 text-[11.5px] text-[#D4D4D8]"
              >
                {tag}: {info.sessions} · {Math.round((info.minutes / 60) * 10) / 10}h
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Habits list */}
      {report.habitRows.length > 0 && (
        <div className="hairline-t space-y-2 pt-4">
          <div className="text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Per-Habit Totals
          </div>
          <div className="divide-y divide-white/[0.05]">
            {report.habitRows.map((h) => (
              <div key={`${h.space}-${h.name}`} className="flex items-center justify-between py-2 text-[13px]">
                <span className="text-[#E4E4E7]">
                  {h.name}{' '}
                  {space === 'life' && <span className="text-[11px] text-[#71717A]">· {h.space}</span>}
                </span>
                <span className="tabular text-[#A1A1AA]">
                  {h.checkins} days · best {h.bestStreak}d
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

const Metric: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div className="text-[11px] text-[#71717A]">{label}</div>
    <div className="tabular mt-0.5 text-[16px] font-semibold text-[#F4F4F5]">{value}</div>
  </div>
);
