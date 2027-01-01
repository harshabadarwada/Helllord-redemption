import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Clock,
  Dumbbell,
  FileText,
  Flame,
  Footprints,
  Heart,
  Plus,
  Shield,
  Target,
  Wallet,
} from 'lucide-react';
import type { DomainSpace, NavTab, ViewSpace } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { MAX_REVIVES } from '../../store/defaults';
import {
  addDays,
  formatCurrency,
  formatFullDate,
  getCountdownLabel,
  getYearProgress,
  toDateKey,
} from '../../utils/dates';
import { computeGoalProgress, computeSpaceSnapshot } from '../../utils/metrics';
import { computeGymExerciseTargets, computeHunterRPG, computeNextRunTarget } from '../../utils/rpg';
import { getSeasonPalette } from '../../utils/seasons';
import { getLentRemaining } from '../finance/LentTrackerSection';
import { GrowthCore, type CoreMomentum } from '../ui/GrowthCore';
import { DailyQuoteCard } from '../ui/DailyQuoteCard';
import { WorkModeStrip } from '../daily/WorkModeStrip';
import { SystemRadar } from '../ui/SystemRadar';
import { CompletionGraph } from '../ui/CompletionGraph';
import { MoneyFlowGraph } from '../ui/MoneyFlowGraph';
import { ProgressBar } from '../ui/ProgressBar';
import { YearEndReport } from '../ui/YearEndReport';
import { Sheet } from '../ui/Sheet';

interface StatusDashboardViewProps {
  onNavigate: (space: ViewSpace, tab: NavTab) => void;
  onQuickAdd: () => void;
}

export const StatusDashboardView: React.FC<StatusDashboardViewProps> = ({
  onNavigate,
  onQuickAdd,
}) => {
  const { state, getAccentColor, useRevive, addGoal, updateGoal, notify } = useAppStore();
  const [reportOpen, setReportOpen] = useState(false);
  const [reviveOpen, setReviveOpen] = useState(false);
  const [reviveDate, setReviveDate] = useState(addDays(toDateKey(), -1));
  const [reviveReason, setReviveReason] = useState('');
  const [targetTitle, setTargetTitle] = useState('');
  const [targetSpace, setTargetSpace] = useState<DomainSpace>('personal');

  const todayKey = toDateKey();
  const yesterdayKey = addDays(todayKey, -1);
  const activeYear = state.settings.activeYear;
  const yearProgress = getYearProgress(activeYear, todayKey);
  const season = getSeasonPalette(state.settings.seasonMode);
  const revivesLeft = Math.max(0, MAX_REVIVES - (state.settings.revivesUsed || 0));
  const currency = state.settings.currency;
  const unit = state.settings.weightUnit;

  const accent = getAccentColor('life');
  const workAccent = getAccentColor('work');
  const personalAccent = getAccentColor('personal');

  const rpg = useMemo(() => computeHunterRPG(state, todayKey), [state, todayKey]);
  const runStats = useMemo(
    () => computeNextRunTarget(state.personal.runs || [], state.settings.runIncrementKm || 0.2),
    [state.personal.runs, state.settings.runIncrementKm]
  );
  const gymTargets = useMemo(
    () => computeGymExerciseTargets(state.personal.workouts, state.settings.gymIncrementWeight || 2.5),
    [state.personal.workouts, state.settings.gymIncrementWeight]
  );

  const workSnap = computeSpaceSnapshot(state.work, todayKey, activeYear);
  const personalSnap = computeSpaceSnapshot(state.personal, todayKey, activeYear);

  // Critical deadlines across projects, goals & lent money paybacks
  const deadlines = useMemo(() => {
    const list: Array<{
      id: string;
      space: 'work' | 'personal';
      tab: NavTab;
      kind: 'PROJECT' | 'GOAL' | 'COLLECT';
      title: string;
      date: string;
      urgent: boolean;
    }> = [];

    for (const sp of ['work', 'personal'] as const) {
      const sd = sp === 'work' ? state.work : state.personal;
      for (const p of sd.projects) {
        if (p.status !== 'done' && p.deadline) {
          list.push({
            id: `p-${p.id}`,
            space: sp,
            tab: 'projects',
            kind: 'PROJECT',
            title: p.title,
            date: p.deadline,
            urgent: p.deadline <= todayKey,
          });
        }
      }
      for (const g of sd.goals) {
        if (g.status === 'active' && g.targetDate) {
          list.push({
            id: `g-${g.id}`,
            space: sp,
            tab: 'goals',
            kind: 'GOAL',
            title: g.title,
            date: g.targetDate,
            urgent: g.targetDate <= todayKey,
          });
        }
      }
      for (const l of sd.lentEntries) {
        if (!l.settled && l.direction === 'lent' && l.dueDate) {
          list.push({
            id: `l-${l.id}`,
            space: sp,
            tab: 'finances',
            kind: 'COLLECT',
            title: `Collect ${formatCurrency(getLentRemaining(l), currency)} from ${l.person}`,
            date: l.dueDate,
            urgent: l.dueDate <= todayKey,
          });
        }
      }
    }

    return list.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [state, todayKey, currency]);

  const combinedTx = [...state.work.transactions, ...state.personal.transactions];
  const combinedReceived = workSnap.yearFinance.income + personalSnap.yearFinance.income;
  const combinedSpent = workSnap.yearFinance.expense + personalSnap.yearFinance.expense;
  const combinedLentPending = [...state.work.lentEntries, ...state.personal.lentEntries]
    .filter((e) => !e.settled && e.direction === 'lent')
    .reduce((sum, e) => sum + getLentRemaining(e), 0);

  const ranToday = (state.personal.runs || []).some((r) => r.date === todayKey);
  const trainedToday = state.personal.workouts.some((w) => w.date === todayKey);
  const eodToday = state.endOfDayLogs[todayKey];
  const eodSealed = Boolean(eodToday && eodToday.things.every((t) => t.trim().length > 0));
  const totalHabitsToday = workSnap.activeHabitsCount + personalSnap.activeHabitsCount;
  const doneHabitsToday = workSnap.habitsDoneToday + personalSnap.habitsDoneToday;

  const yearTargets = useMemo(() => {
    return [
      ...state.work.goals.filter((g) => g.year === activeYear).map((g) => ({ ...g, space: 'work' as const })),
      ...state.personal.goals.filter((g) => g.year === activeYear).map((g) => ({ ...g, space: 'personal' as const })),
    ].sort((a, b) => (a.status === 'completed' ? 1 : b.status === 'completed' ? -1 : computeGoalProgress(b) - computeGoalProgress(a)));
  }, [state.work.goals, state.personal.goals, activeYear]);

  const handlePushTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = targetTitle.trim();
    if (!clean) return;
    const catId = state.settings.categories[targetSpace][0]?.id || '';
    addGoal(targetSpace, {
      title: clean,
      categoryId: catId,
      year: activeYear,
      status: 'active',
      milestones: [],
      manualProgress: 0,
    });
    setTargetTitle('');
    notify(`[ SYSTEM ] 2027 Target locked into ${targetSpace}`);
  };

  // Daily scaling momentum: scales UP when winning today, DOWN on missed yesterday (unless revived)
  const yesterdayProtected = state.settings.reviveHistory.some((r) => r.date === yesterdayKey);
  const yesterdayHadWork =
    state.work.tasks.some((t) => t.date === yesterdayKey) ||
    state.personal.tasks.some((t) => t.date === yesterdayKey);
  const yesterdayCompletedAll =
    yesterdayHadWork &&
    state.work.tasks.filter((t) => t.date === yesterdayKey).every((t) => t.completed) &&
    state.personal.tasks.filter((t) => t.date === yesterdayKey).every((t) => t.completed);
  const todayScore =
    (ranToday ? 1 : 0) +
    (trainedToday ? 1 : 0) +
    doneHabitsToday +
    workSnap.todayTasksDone +
    personalSnap.todayTasksDone;

  const coreMomentum: CoreMomentum =
    yesterdayHadWork && !yesterdayCompletedAll && !yesterdayProtected && todayScore === 0
      ? 'penalty'
      : todayScore > 0
      ? 'ascending'
      : 'neutral';

  const scaleFactor =
    coreMomentum === 'penalty'
      ? 0.88
      : coreMomentum === 'ascending'
      ? Math.min(1.14, 1.04 + todayScore * 0.02)
      : 1;

  // Hours left today until midnight reset
  const now = new Date();
  const hoursLeft = Math.max(0, 23 - now.getHours());
  const minsLeft = Math.max(0, 59 - now.getMinutes());

  return (
    <div className="animate-view space-y-6">
      {/* Top SYSTEM Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: accent }}>
            <Shield className="h-3.5 w-3.5" />
            <span>[ SYSTEM · {activeYear} · DAY {yearProgress.day || 1} OF {yearProgress.totalDays} ]</span>
            <span className="rounded-md border border-white/[0.12] bg-white/[0.04] px-2 py-0.5 text-[10px]">
              {season.label}
            </span>
          </div>
          <h1 className="sys-glow mt-1 text-[28px] font-bold tracking-[-0.03em] text-[#F4F4F5] sm:text-[32px]">
            STATUS WINDOW
          </h1>
          <p className="text-[12.5px] text-[#71717A]">
            {formatFullDate(todayKey)}
            {state.settings.userName ? ` · Hunter ${state.settings.userName}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('life', 'diary')}
            className="btn-ghost px-3.5 py-2 text-[12px] text-[#F4F4F5]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Diary
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="btn-ghost px-3.5 py-2 text-[12px] text-[#F4F4F5]"
          >
            <FileText className="h-3.5 w-3.5" />
            {activeYear} Report
          </button>
        </div>
      </header>

      {/* HERO: Hunter Growth Core + Level/Rank + Radar */}
      <section className="sys-panel stagger-1 rounded-2xl p-5 sm:p-6">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-12">
          {/* Left: Evolution Core + Rank + XP */}
          <div className="flex flex-col gap-5 md:col-span-7">
            <div className="flex items-center gap-5">
              <GrowthCore
                level={rpg.level}
                stageIndex={rpg.growthStageIndex}
                xpPercent={rpg.xpPercent}
                accent={accent}
                momentum={coreMomentum}
                scaleFactor={scaleFactor}
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="tabular inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-[0.08em]"
                    style={{
                      borderColor: accent,
                      color: accent,
                      backgroundColor: 'rgba(56,189,248,0.1)',
                    }}
                  >
                    {rpg.rank}-RANK
                  </span>
                  <span className="text-[12px] font-semibold tracking-[0.06em] text-[#D4D4D8] uppercase">
                    {rpg.rankTitle}
                  </span>
                  {coreMomentum === 'penalty' && (
                    <span className="rounded-md bg-[#D47B7B]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#E49595]">
                      PENALTY
                    </span>
                  )}
                  {coreMomentum === 'ascending' && (
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                      style={{ backgroundColor: season.badgeBg, color: accent }}
                    >
                      GROWING ▲
                    </span>
                  )}
                </div>
                <div className="text-[18px] font-bold tracking-[-0.02em] text-[#F4F4F5]">
                  {rpg.growthStage}
                </div>
                <div className="tabular text-[12px] text-[#71717A]">
                  Total XP: <span className="font-semibold text-[#D4D4D8]">{rpg.xp}</span> · Next level in{' '}
                  <span className="font-semibold text-[#D4D4D8]">
                    {rpg.xpForNextLevel - rpg.xpIntoLevel} XP
                  </span>
                </div>
                {/* 3 Revives Only (Phoenix Crystals) */}
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  <div className="flex items-center gap-1" title={`${revivesLeft} of ${MAX_REVIVES} revives remaining in 2027`}>
                    {[0, 1, 2].map((i) => {
                      const alive = i < revivesLeft;
                      return (
                        <Heart
                          key={i}
                          className="h-3.5 w-3.5 transition-all"
                          style={{
                            color: alive ? accent : '#52525B',
                            fill: alive ? accent : 'transparent',
                            opacity: alive ? 1 : 0.4,
                          }}
                        />
                      );
                    })}
                    <span className="tabular ml-1 text-[11px] font-semibold text-[#A1A1AA]">
                      {revivesLeft}/{MAX_REVIVES} Revives
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={revivesLeft === 0}
                    onClick={() => {
                      setReviveDate(yesterdayKey);
                      setReviveReason('');
                      setReviveOpen(true);
                    }}
                    className="rounded-md border border-white/[0.12] px-2 py-0.5 text-[10.5px] font-medium text-[#D4D4D8] transition hover:border-white/25 disabled:opacity-35"
                  >
                    {revivesLeft > 0 ? 'Use Revive' : 'No Revives Left'}
                  </button>
                </div>
              </div>
            </div>

            {/* XP Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[10.5px] font-semibold tracking-[0.08em] text-[#71717A] uppercase">
                <span>XP Progress</span>
                <span className="tabular" style={{ color: accent }}>
                  {rpg.xpIntoLevel} / {rpg.xpForNextLevel} ({rpg.xpPercent}%)
                </span>
              </div>
              <ProgressBar value={Math.max(rpg.xp > 0 ? 3 : 0, rpg.xpPercent)} color={accent} height={6} />
            </div>

            {/* 6 Compact RPG Attribute Bars */}
            <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3">
              {rpg.attributes.map((attr) => (
                <div key={attr.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold tracking-[0.06em] text-[#D4D4D8]">{attr.key}</span>
                    <span className="tabular text-[#71717A]">{attr.raw}</span>
                  </div>
                  <ProgressBar value={attr.value} color={accent} height={3} />
                </div>
              ))}
            </div>
          </div>

          {/* Right: 6-Axis Hexagon Radar */}
          <div className="md:col-span-5">
            <SystemRadar attributes={rpg.attributes} accent={accent} />
          </div>
        </div>
      </section>

      {/* Daily 365 Morning Quote Card */}
      <DailyQuoteCard accent={accent} />

      {/* Constant Mon–Fri Work Mode (Office / WFH / Leave) */}
      <WorkModeStrip dateKey={todayKey} compact={false} />

      {/* 2027 TARGETS — Push & Track right on Dashboard */}
      <section className="sys-panel space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
              <Target className="h-3.5 w-3.5" />
              2027 Targets · Push &amp; Track
            </div>
            <p className="mt-0.5 text-[12px] text-[#71717A]">
              Push a new target or bump progress directly from your main dashboard.
            </p>
          </div>
          <span className="tabular text-[11.5px] font-semibold text-[#A1A1AA]">
            {yearTargets.filter((g) => g.status === 'completed').length} / {yearTargets.length} done
          </span>
        </div>

        <form onSubmit={handlePushTarget} className="flex flex-wrap gap-2">
          <select
            value={targetSpace}
            onChange={(e) => setTargetSpace(e.target.value as DomainSpace)}
            aria-label="Target space"
            className="rounded-xl border border-white/[0.1] bg-[#141418] px-3 py-2 text-[12.5px] font-medium text-[#E4E4E7] outline-none"
          >
            <option value="personal" className="bg-[#0A1222]">Personal</option>
            <option value="work" className="bg-[#0A1222]">Work</option>
          </select>
          <input
            value={targetTitle}
            onChange={(e) => setTargetTitle(e.target.value)}
            placeholder="Push a new 2027 target..."
            className="field flex-1 py-2 text-[13.5px]"
          />
          <button type="submit" disabled={!targetTitle.trim()} className="btn-primary px-4 py-2 text-[13px]">
            <Plus className="h-4 w-4" />
            Push
          </button>
        </form>

        {yearTargets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-5 text-center text-[12.5px] text-[#71717A]">
            No 2027 targets yet — push your first target above to track it live all year.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {yearTargets.slice(0, 6).map((goal) => {
              const pct = computeGoalProgress(goal);
              const gAccent = goal.space === 'work' ? workAccent : personalAccent;
              const hasNumeric = typeof goal.targetValue === 'number' && goal.targetValue > 0;
              return (
                <div
                  key={goal.id}
                  className="space-y-2 rounded-xl border border-white/[0.08] bg-[#141418] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate(goal.space, 'goals')}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-[10px] font-bold tracking-[0.06em] uppercase" style={{ color: gAccent }}>
                        {goal.space}
                      </div>
                      <div className={`truncate text-[13.5px] font-semibold ${goal.status === 'completed' ? 'text-[#71717A] line-through' : 'text-[#F4F4F5]'}`}>
                        {goal.title}
                      </div>
                    </button>
                    <span className="tabular text-[13px] font-bold text-[#F4F4F5]">{pct}%</span>
                  </div>
                  <ProgressBar value={pct} color={gAccent} height={3} />
                  {goal.status !== 'completed' && (
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="tabular text-[11px] text-[#71717A]">
                        {hasNumeric ? `${goal.currentValue ?? 0} / ${goal.targetValue} ${goal.unit || ''}` : 'Manual progress'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (hasNumeric) {
                            updateGoal(goal.space, goal.id, {
                              currentValue: (goal.currentValue ?? 0) + 1,
                            });
                          } else {
                            const next = Math.min(100, (goal.manualProgress ?? 0) + 10);
                            updateGoal(goal.space, goal.id, {
                              manualProgress: next,
                              status: next >= 100 ? 'completed' : 'active',
                            });
                          }
                        }}
                        className="rounded-md border border-white/[0.12] px-2 py-0.5 text-[10.5px] font-semibold text-[#F4F4F5] hover:border-white/25"
                      >
                        {hasNumeric ? '+1' : '+10%'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Happy-Path Quick Launchers */}
      <section className="stagger-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <ActionTile
          icon={<Footprints className="h-4 w-4" />}
          label="Log Run"
          hint={`Target: ${runStats.nextTargetKm} km`}
          accent={accent}
          done={ranToday}
          onClick={() => onNavigate('personal', 'logs')}
        />
        <ActionTile
          icon={<Dumbbell className="h-4 w-4" />}
          label="Log Gym"
          hint={gymTargets[0] ? `${gymTargets[0].name}: ${gymTargets[0].targetWeight}${unit}` : 'Progressive overload'}
          accent={accent}
          done={trainedToday}
          onClick={() => onNavigate('personal', 'logs')}
        />
        <ActionTile
          icon={<Wallet className="h-4 w-4" />}
          label="Money Flow"
          hint={`Net ${formatCurrency(combinedReceived - combinedSpent, currency)}`}
          accent={workAccent}
          onClick={() => onNavigate('personal', 'finances')}
        />
        <ActionTile
          icon={<Plus className="h-4 w-4" />}
          label="Quick Quest"
          hint="Task, habit, lent..."
          accent={accent}
          onClick={onQuickAdd}
        />
      </section>

      {/* DAILY QUEST + CRITICAL DEADLINES */}
      <div className="stagger-3 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Iconic Daily Quest Panel */}
        <section className="sys-panel space-y-4 rounded-2xl p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
                [ DAILY QUEST · BECOME STRONGER ]
              </div>
              <h2 className="mt-0.5 text-[16px] font-bold text-[#F4F4F5]">
                Today&apos;s Happy Path
              </h2>
            </div>
            <div className="tabular inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#141418] px-2.5 py-1 text-[11px] font-medium text-[#D4D4D8]">
              <Clock className="h-3 w-3" style={{ color: accent }} />
              {hoursLeft}h {String(minsLeft).padStart(2, '0')}m left
            </div>
          </div>

          <div className="divide-y divide-white/[0.06]">
            <QuestRow
              title={`Running Quest · ${runStats.nextTargetKm} km`}
              sub={
                runStats.lastRun
                  ? `No decrease! Last was ${runStats.lastRun.distanceKm} km`
                  : 'First run sets your baseline floor'
              }
              reward="+40 XP"
              done={ranToday}
              accent={accent}
              onClick={() => onNavigate('personal', 'logs')}
            />
            <QuestRow
              title={
                gymTargets[0]
                  ? `Gym Quest · Beat ${gymTargets[0].name} (${gymTargets[0].targetWeight} ${unit} × ${gymTargets[0].targetReps})`
                  : 'Gym Quest · Log sets & weights'
              }
              sub="Track progressive overload volume"
              reward="+50 XP"
              done={trainedToday}
              accent={accent}
              onClick={() => onNavigate('personal', 'logs')}
            />
            <QuestRow
              title="Habits Ring"
              sub={
                totalHabitsToday > 0
                  ? `${doneHabitsToday} / ${totalHabitsToday} completed today`
                  : 'Tap Habits to activate Gym, Running, Editing, etc.'
              }
              reward="+12 XP ea"
              done={totalHabitsToday > 0 && doneHabitsToday === totalHabitsToday}
              accent={accent}
              onClick={() => onNavigate('personal', 'habits')}
            />
            <QuestRow
              title="Work Priority Tasks"
              sub={
                workSnap.todayTasksCount > 0
                  ? `${workSnap.todayTasksDone} / ${workSnap.todayTasksCount} cleared`
                  : 'Set today’s main career mission'
              }
              reward="+15 XP ea"
              done={workSnap.todayTasksCount > 0 && workSnap.todayTasksDone === workSnap.todayTasksCount}
              accent={workAccent}
              onClick={() => onNavigate('work', 'today')}
            />
            <QuestRow
              title="End of Day · 3 Things Covered"
              sub={
                eodSealed
                  ? 'Day sealed in your personal diary'
                  : 'Write 3 things you covered today before sleeping'
              }
              reward="+30 XP"
              done={eodSealed}
              accent={accent}
              onClick={() => onNavigate('life', 'diary')}
            />
          </div>
        </section>

        {/* Critical Deadlines */}
        <section className="sys-panel space-y-4 rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
                <Target className="h-3.5 w-3.5" />
                Deadlines &amp; Bosses
              </div>
              <h2 className="mt-0.5 text-[16px] font-bold text-[#F4F4F5]">
                Upcoming Countdown
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('life', 'calendar')}
              className="text-[11.5px] text-[#71717A] hover:text-[#F4F4F5]"
            >
              Calendar →
            </button>
          </div>

          {deadlines.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.1] px-4 py-8 text-center">
              <Flame className="mb-2 h-5 w-5 text-[#52525B]" />
              <p className="text-[12.5px] text-[#71717A]">
                No deadlines set yet. Add a project deadline, goal date, or lent payback date to lock countdown timers here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {deadlines.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onNavigate(d.space, d.tab)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:opacity-85"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9.5px] font-bold tracking-[0.06em] text-[#71717A]">
                        {d.kind}
                      </span>
                      {d.urgent && <AlertTriangle className="h-3 w-3 text-[#E49595]" />}
                    </div>
                    <div className="truncate text-[13.5px] font-medium text-[#F4F4F5]">{d.title}</div>
                  </div>
                  <span
                    className={`tabular shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold ${
                      d.urgent ? 'bg-[#D47B7B]/20 text-[#E49595]' : 'bg-white/[0.06] text-[#D4D4D8]'
                    }`}
                  >
                    {getCountdownLabel(d.date, todayKey)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {combinedLentPending > 0 && (
            <div className="hairline-t flex items-center justify-between pt-3 text-[12px]">
              <span className="text-[#71717A]">Lent pending to collect</span>
              <button
                type="button"
                onClick={() => onNavigate('personal', 'finances')}
                className="tabular font-semibold"
                style={{ color: accent }}
              >
                {formatCurrency(combinedLentPending, currency)} →
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Work vs Personal Space Split */}
      <section className="stagger-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <SpacePanel
          title="Work"
          subtitle="Career, ventures, output & work money"
          accent={workAccent}
          currency={currency}
          snap={workSnap}
          extraLabel="Skills & wins"
          extraValue={String(state.work.growthLogs.length)}
          onOpen={() => onNavigate('work', 'today')}
        />
        <SpacePanel
          title="Personal"
          subtitle="Gym, running, editing, cinematography & life"
          accent={personalAccent}
          currency={currency}
          snap={personalSnap}
          extraLabel="Runs · Gym"
          extraValue={`${(state.personal.runs || []).length} · ${state.personal.workouts.length}`}
          onOpen={() => onNavigate('personal', 'today')}
        />
      </section>

      {/* Completion Trend Graph */}
      <CompletionGraph
        mode="dual"
        title="Completion Tracker · Work vs Personal"
        workData={state.work}
        personalData={state.personal}
        workAccent={workAccent}
        personalAccent={personalAccent}
        defaultRange="30d"
        showHeatmap
      />

      {/* Combined Money Flow */}
      <MoneyFlowGraph
        transactions={combinedTx}
        year={activeYear}
        currency={currency}
        receivedColor={accent}
        title="Combined Money Flow · Received vs Spent"
      />

      <Sheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`${activeYear} Year-End Report`}
        subtitle="All real XP, workouts, runs, skills, and finances ready to export."
        maxWidthClass="md:max-w-[680px]"
      >
        <YearEndReport space="life" year={activeYear} />
      </Sheet>

      {/* 3-Revives Protection Sheet */}
      <Sheet
        open={reviveOpen}
        onClose={() => setReviveOpen(false)}
        title={`Use Revive (${revivesLeft}/${MAX_REVIVES} Left)`}
        subtitle="Protects one missed day & restores your streak. Only 3 revives exist for all of 2027."
        maxWidthClass="md:max-w-[420px]"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const ok = useRevive(reviveDate, reviveReason);
            if (ok) setReviveOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="field-label">Missed day to protect</label>
            <input
              type="date"
              required
              value={reviveDate}
              onChange={(e) => setReviveDate(e.target.value)}
              className="field tabular"
            />
          </div>
          <div>
            <label className="field-label">Reason (optional)</label>
            <input
              type="text"
              value={reviveReason}
              onChange={(e) => setReviveReason(e.target.value)}
              placeholder="e.g. Fever, travel, emergency..."
              className="field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setReviveOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Spend 1 Revive
            </button>
          </div>
        </form>
      </Sheet>
    </div>
  );
};

const ActionTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  hint: string;
  accent: string;
  done?: boolean;
  onClick: () => void;
}> = ({ icon, label, hint, accent, done, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="card-elevate flex flex-col items-start rounded-2xl border border-white/[0.08] bg-[#111114] p-3.5 text-left"
  >
    <div className="flex w-full items-center justify-between">
      <span style={{ color: accent }}>{icon}</span>
      {done && (
        <span className="rounded-full px-1.5 py-0.5 text-[9.5px] font-bold" style={{ backgroundColor: accent, color: '#030712' }}>
          DONE
        </span>
      )}
    </div>
    <div className="mt-2.5 text-[13.5px] font-semibold text-[#F4F4F5]">{label}</div>
    <div className="tabular mt-0.5 truncate text-[11px] text-[#71717A]">{hint}</div>
  </button>
);

const QuestRow: React.FC<{
  title: string;
  sub: string;
  reward: string;
  done: boolean;
  accent: string;
  onClick: () => void;
}> = ({ title, sub, reward, done, accent, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:opacity-85"
  >
    <div className="flex min-w-0 items-center gap-3">
      <span
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border"
        style={{
          borderColor: done ? accent : 'rgba(148,184,218,0.35)',
          backgroundColor: done ? accent : 'transparent',
        }}
      >
        {done && <span className="text-[10px] font-bold text-[#030712]">✓</span>}
      </span>
      <div className="min-w-0">
        <div className={`truncate text-[13.5px] font-semibold ${done ? 'text-[#71717A] line-through' : 'text-[#F4F4F5]'}`}>
          {title}
        </div>
        <div className="truncate text-[11.5px] text-[#71717A]">{sub}</div>
      </div>
    </div>
    <span className="tabular shrink-0 text-[11px] font-bold" style={{ color: accent }}>
      {reward}
    </span>
  </button>
);

const SpacePanel: React.FC<{
  title: string;
  subtitle: string;
  accent: string;
  currency: string;
  snap: ReturnType<typeof computeSpaceSnapshot>;
  extraLabel: string;
  extraValue: string;
  onOpen: () => void;
}> = ({ title, subtitle, accent, currency, snap, extraLabel, extraValue, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    className="card-elevate flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-5 text-left"
  >
    <div className="flex w-full items-start justify-between">
      <div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
          <h3 className="text-[17px] font-bold text-[#F4F4F5]">{title}</h3>
        </div>
        <p className="mt-0.5 text-[12px] text-[#71717A]">{subtitle}</p>
      </div>
      <ArrowRight className="mt-1 h-4 w-4 text-[#71717A]" />
    </div>
    <div className="mt-4 grid w-full grid-cols-3 gap-3 text-[12px]">
      <div>
        <div className="text-[10.5px] text-[#71717A]">Today</div>
        <div className="tabular font-semibold text-[#F4F4F5]">
          {snap.todayTasksDone}/{snap.todayTasksCount}
        </div>
      </div>
      <div>
        <div className="text-[10.5px] text-[#71717A]">Month net</div>
        <div className="tabular font-semibold text-[#F4F4F5]">
          {formatCurrency(snap.monthFinance.net, currency)}
        </div>
      </div>
      <div>
        <div className="text-[10.5px] text-[#71717A]">{extraLabel}</div>
        <div className="tabular font-semibold text-[#F4F4F5]">{extraValue}</div>
      </div>
    </div>
    <ProgressBar value={snap.avgGoalProgress} color={accent} height={2.5} className="mt-4" />
  </button>
);
