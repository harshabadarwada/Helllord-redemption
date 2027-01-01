import React, { useState } from 'react';
import { ArrowRight, Calendar, Clock, FileText } from 'lucide-react';
import type { NavTab, ViewSpace } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import {
  formatCurrency,
  formatFullDate,
  getCountdownLabel,
  getGreeting,
  getYearProgress,
  toDateKey,
} from '../../utils/dates';
import { computeSpaceSnapshot } from '../../utils/metrics';
import { ProgressBar } from '../ui/ProgressBar';
import { CompletionGraph } from '../ui/CompletionGraph';
import { MoneyFlowGraph } from '../ui/MoneyFlowGraph';
import { YearEndReport } from '../ui/YearEndReport';
import { Sheet } from '../ui/Sheet';
import { getLentRemaining } from '../finance/LentTrackerSection';

interface LifeOverviewViewProps {
  onNavigate: (space: ViewSpace, tab: NavTab) => void;
}

export const LifeOverviewView: React.FC<LifeOverviewViewProps> = ({ onNavigate }) => {
  const { state, getAccentColor } = useAppStore();
  const [reportOpen, setReportOpen] = useState(false);
  const todayKey = toDateKey();
  const activeYear = state.settings.activeYear;
  const yearProgress = getYearProgress(activeYear, todayKey);
  const workSnap = computeSpaceSnapshot(state.work, todayKey, activeYear);
  const personalSnap = computeSpaceSnapshot(state.personal, todayKey, activeYear);

  const workAccent = getAccentColor('work');
  const personalAccent = getAccentColor('personal');
  const currency = state.settings.currency;

  const totalTodayTasks = workSnap.todayTasksCount + personalSnap.todayTasksCount;
  const totalTodayDone = workSnap.todayTasksDone + personalSnap.todayTasksDone;
  const totalHabits = workSnap.activeHabitsCount + personalSnap.activeHabitsCount;
  const totalHabitsDone = workSnap.habitsDoneToday + personalSnap.habitsDoneToday;
  const totalActiveGoals = workSnap.yearGoalsCount + personalSnap.yearGoalsCount;
  const combinedGoalAvg =
    totalActiveGoals > 0
      ? Math.round(
          (workSnap.avgGoalProgress * workSnap.yearGoalsCount +
            personalSnap.avgGoalProgress * personalSnap.yearGoalsCount) /
            totalActiveGoals
        )
      : 0;

  const upcomingDeadlines = [
    ...workSnap.upcomingDeadlines.map((p) => ({ ...p, space: 'work' as const })),
    ...personalSnap.upcomingDeadlines.map((p) => ({ ...p, space: 'personal' as const })),
  ]
    .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
    .slice(0, 5);

  const combinedTx = [...state.work.transactions, ...state.personal.transactions];
  const combinedReceived = workSnap.yearFinance.income + personalSnap.yearFinance.income;
  const combinedSpent = workSnap.yearFinance.expense + personalSnap.yearFinance.expense;
  const combinedNet = combinedReceived - combinedSpent;
  const combinedLentPending = [...state.work.lentEntries, ...state.personal.lentEntries]
    .filter((e) => !e.settled && e.direction === 'lent')
    .reduce((sum, e) => sum + getLentRemaining(e), 0);
  const combinedLentPeople = [...state.work.lentEntries, ...state.personal.lentEntries].filter(
    (e) => !e.settled && e.direction === 'lent' && getLentRemaining(e) > 0
  ).length;

  return (
    <div className="animate-view space-y-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            {formatFullDate(todayKey)}
          </p>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[#F4F4F5] sm:text-[32px]">
            {getGreeting()}
            {state.settings.userName ? `, ${state.settings.userName}` : ''}
          </h1>
          <p className="text-[14px] text-[#71717A]">
            Combined pulse across your separate Work and Personal spaces.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="btn-ghost px-3.5 py-2 text-[12.5px] text-[#E4E4E7]"
        >
          <FileText className="h-3.5 w-3.5" />
          {activeYear} Report
        </button>
      </header>

      {/* 2027 Progress Hero — animated eclipse arc */}
      <section className="stagger-1 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative flex h-[64px] w-[64px] shrink-0 items-center justify-center">
              <div
                className="animate-glow-breath pointer-events-none absolute inset-0 rounded-full blur-xl"
                style={{ backgroundColor: '#F4F4F5' }}
              />
              <svg viewBox="0 0 64 64" className="relative h-[64px] w-[64px] -rotate-90">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="rgba(160,160,170,0.16)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  fill="none"
                  stroke="var(--text)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 26}
                  strokeDashoffset={2 * Math.PI * 26 * (1 - Math.max(0.02, yearProgress.percent / 100))}
                  style={{ transition: 'stroke-dashoffset 1000ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
              </svg>
              <span className="tabular absolute text-[11px] font-semibold text-[#F4F4F5]">
                {yearProgress.status === 'upcoming' ? `D0` : `D${yearProgress.day}`}
              </span>
            </div>
            <div>
              <div className="text-[11px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
                {activeYear} Progress
              </div>
              <div className="tabular mt-0.5 text-[34px] leading-none font-semibold tracking-[-0.04em] text-[#F4F4F5]">
                {yearProgress.status === 'upcoming'
                  ? `T-${yearProgress.daysUntilStart}d`
                  : `${yearProgress.percent}%`}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="tabular text-[13px] font-medium text-[#D4D4D8]">
              {yearProgress.status === 'upcoming'
                ? `Starts Jan 1, ${activeYear}`
                : yearProgress.status === 'past'
                ? `${yearProgress.totalDays} days completed`
                : `Day ${yearProgress.day} of ${yearProgress.totalDays}`}
            </div>
            <div className="tabular mt-0.5 text-[12px] text-[#71717A]">
              {yearProgress.status === 'upcoming'
                ? `${yearProgress.totalDays} days ahead`
                : `${yearProgress.daysRemaining} days left`}
            </div>
          </div>
        </div>
        <ProgressBar value={yearProgress.percent} color="#F4F4F5" height={4} />

        {/* Quiet combined metrics row */}
        <div className="hairline-t grid grid-cols-3 gap-4 pt-5">
          <div>
            <div className="text-[11px] text-[#71717A]">Today&apos;s tasks</div>
            <div className="tabular mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              {totalTodayTasks > 0 ? `${totalTodayDone}/${totalTodayTasks}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#71717A]">Habits today</div>
            <div className="tabular mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              {totalHabits > 0 ? `${totalHabitsDone}/${totalHabits}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#71717A]">Goals avg</div>
            <div className="tabular mt-1 text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              {totalActiveGoals > 0 ? `${combinedGoalAvg}%` : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Two Completely Separate Spaces */}
      <section className="stagger-2 grid grid-cols-1 gap-4 md:grid-cols-2">
        <SpaceSummaryPanel
          title="Work"
          subtitle="Career, ventures, output & work finance"
          accent={workAccent}
          currency={currency}
          snap={workSnap}
          extraLabel="Skills & wins"
          extraValue={String(state.work.growthLogs.length)}
          onOpen={() => onNavigate('work', 'today')}
          onQuickJump={(tab) => onNavigate('work', tab)}
        />
        <SpaceSummaryPanel
          title="Personal"
          subtitle="Body, health, habits, learning & life"
          accent={personalAccent}
          currency={currency}
          snap={personalSnap}
          extraLabel="Workouts logged"
          extraValue={String(state.personal.workouts.length)}
          onOpen={() => onNavigate('personal', 'today')}
          onQuickJump={(tab) => onNavigate('personal', tab)}
        />
      </section>

      {/* Combined Work vs Personal Completion Graph */}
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

      {/* Combined Money Spent & Received Tracker */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium tracking-[0.04em] text-[#A1A1AA] uppercase">
            Money · Spent &amp; Received ({activeYear})
          </h2>
          <div className="flex items-center gap-3 text-[12px]">
            <button
              type="button"
              onClick={() => onNavigate('work', 'finances')}
              className="text-[#71717A] transition hover:text-[#F4F4F5]"
            >
              Work
            </button>
            <button
              type="button"
              onClick={() => onNavigate('personal', 'finances')}
              className="text-[#71717A] transition hover:text-[#F4F4F5]"
            >
              Personal
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <div className="text-[11px] text-[#71717A]">Received</div>
            <div className="tabular mt-1 text-[18px] font-semibold text-[#F4F4F5]">
              {formatCurrency(combinedReceived, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <div className="text-[11px] text-[#71717A]">Spent</div>
            <div className="tabular mt-1 text-[18px] font-semibold text-[#D4D4D8]">
              {formatCurrency(combinedSpent, currency)}
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4">
            <div className="text-[11px] text-[#71717A]">Net</div>
            <div className="tabular mt-1 text-[18px] font-semibold text-[#F4F4F5]">
              {formatCurrency(combinedNet, currency)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(state.work.lentEntries.some((e) => !e.settled) ? 'work' : 'personal', 'finances')}
            className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4 text-left transition hover:border-white/16"
          >
            <div className="text-[11px] text-[#71717A]">To get back</div>
            <div className="tabular mt-1 text-[18px] font-semibold text-[#F4F4F5]">
              {formatCurrency(combinedLentPending, currency)}
            </div>
            {combinedLentPeople > 0 && (
              <div className="text-[10.5px] text-[#71717A]">
                from {combinedLentPeople} {combinedLentPeople === 1 ? 'person' : 'people'}
              </div>
            )}
          </button>
        </div>

        <MoneyFlowGraph
          transactions={combinedTx}
          year={activeYear}
          currency={currency}
          receivedColor="#F4F4F5"
          title="Combined Money Flow · Received vs Spent"
        />
      </section>

      {/* Upcoming Deadlines (Read-only combined) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium tracking-[0.04em] text-[#A1A1AA] uppercase">
            Upcoming Deadlines
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('life', 'calendar')}
            className="inline-flex items-center gap-1 text-[12px] text-[#71717A] transition hover:text-[#F4F4F5]"
          >
            <Calendar className="h-3.5 w-3.5" />
            Calendar
          </button>
        </div>

        {upcomingDeadlines.length === 0 ? (
          <div className="hairline-t hairline-b py-6 text-[13px] text-[#71717A]">
            No upcoming project deadlines yet. Add projects inside Work or Personal to track deadlines here.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
            {upcomingDeadlines.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onNavigate(p.space, 'projects')}
                className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition hover:bg-white/[0.02]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: p.space === 'work' ? workAccent : personalAccent }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-medium text-[#E4E4E7]">{p.title}</div>
                    <div className="text-[11.5px] text-[#71717A] capitalize">{p.space}</div>
                  </div>
                </div>
                <div className="tabular flex shrink-0 items-center gap-1.5 text-[12px] text-[#A1A1AA]">
                  <Clock className="h-3.5 w-3.5 text-[#52525B]" />
                  {getCountdownLabel(p.deadline, todayKey)}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <Sheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`${activeYear} Year-End Report`}
        subtitle="All real data across Work & Personal ready to export anytime."
        maxWidthClass="md:max-w-[680px]"
      >
        <YearEndReport space="life" year={activeYear} />
      </Sheet>
    </div>
  );
};

interface SpaceSummaryPanelProps {
  title: string;
  subtitle: string;
  accent: string;
  currency: string;
  snap: ReturnType<typeof computeSpaceSnapshot>;
  extraLabel: string;
  extraValue: string;
  onOpen: () => void;
  onQuickJump: (tab: NavTab) => void;
}

const SpaceSummaryPanel: React.FC<SpaceSummaryPanelProps> = ({
  title,
  subtitle,
  accent,
  currency,
  snap,
  extraLabel,
  extraValue,
  onOpen,
  onQuickJump,
}) => (
  <div className="card-elevate flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
    <div>
      <button type="button" onClick={onOpen} className="group flex w-full items-start justify-between text-left">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">{title}</h2>
          </div>
          <p className="mt-1 text-[12.5px] text-[#71717A]">{subtitle}</p>
        </div>
        <ArrowRight className="mt-1 h-4 w-4 text-[#52525B] transition group-hover:translate-x-0.5 group-hover:text-[#F4F4F5]" />
      </button>

      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
        <MetricButton
          label="Today"
          value={snap.todayTasksCount > 0 ? `${snap.todayTasksDone}/${snap.todayTasksCount}` : '0'}
          onClick={() => onQuickJump('today')}
        />
        <MetricButton
          label="Habits (30d)"
          value={snap.activeHabitsCount > 0 ? `${snap.avgHabitRate}%` : '—'}
          onClick={() => onQuickJump('habits')}
        />
        <MetricButton
          label="Active goals"
          value={snap.yearGoalsCount > 0 ? `${snap.yearGoalsCount} · ${snap.avgGoalProgress}%` : '0'}
          onClick={() => onQuickJump('goals')}
        />
        <MetricButton
          label="Active projects"
          value={String(snap.activeProjectsCount)}
          onClick={() => onQuickJump('projects')}
        />
        <MetricButton
          label="Month net"
          value={
            snap.monthFinance.income > 0 || snap.monthFinance.expense > 0
              ? formatCurrency(snap.monthFinance.net, currency)
              : '—'
          }
          onClick={() => onQuickJump('finances')}
        />
        <MetricButton label={extraLabel} value={extraValue} onClick={() => onQuickJump('logs')} />
      </div>
    </div>

    <div className="hairline-t mt-5 pt-3.5">
      <div className="flex items-center justify-between text-[11.5px] text-[#71717A]">
        <span>Goal progress</span>
        <span className="tabular text-[#A1A1AA]">{snap.avgGoalProgress}%</span>
      </div>
      <ProgressBar value={snap.avgGoalProgress} color={accent} height={2.5} className="mt-2" />
    </div>
  </div>
);

const MetricButton: React.FC<{ label: string; value: string; onClick: () => void }> = ({
  label,
  value,
  onClick,
}) => (
  <button type="button" onClick={onClick} className="text-left transition hover:opacity-80">
    <div className="text-[11px] text-[#71717A]">{label}</div>
    <div className="tabular mt-0.5 text-[15px] font-medium text-[#E4E4E7]">{value}</div>
  </button>
);
