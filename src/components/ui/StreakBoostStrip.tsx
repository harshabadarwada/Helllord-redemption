import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Sparkles } from 'lucide-react';
import type { Habit } from '../../types/models';
import { toDateKey } from '../../utils/dates';
import { computeHabitStreaks } from '../../utils/metrics';
import { ProgressBar } from './ProgressBar';

const MILESTONES = [3, 7, 14, 21, 30, 66, 100, 180, 365];

interface StreakBoostStripProps {
  habits: Habit[];
  accent: string;
  spaceLabel: string;
}

export const StreakBoostStrip: React.FC<StreakBoostStripProps> = ({
  habits,
  accent,
  spaceLabel,
}) => {
  const todayKey = toDateKey();
  const active = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  const stats = useMemo(() => {
    const doneToday = active.filter((h) => h.completedDates.includes(todayKey)).length;
    const total = active.length;
    const pctToday = total > 0 ? Math.round((doneToday / total) * 100) : 0;

    let bestCurrent = 0;
    let bestAllTime = 0;
    let leadHabitName = '';

    for (const h of active) {
      const s = computeHabitStreaks(h, todayKey);
      if (s.currentStreak > bestCurrent) {
        bestCurrent = s.currentStreak;
        leadHabitName = h.name;
      }
      if (s.bestStreak > bestAllTime) bestAllTime = s.bestStreak;
    }

    const nextMilestone = MILESTONES.find((m) => m > bestCurrent) ?? 365;
    const prevMilestone = [...MILESTONES].reverse().find((m) => m <= bestCurrent) ?? 0;
    const milestonePct =
      bestCurrent >= 365
        ? 100
        : Math.round(((bestCurrent - prevMilestone) / (nextMilestone - prevMilestone)) * 100);

    return { doneToday, total, pctToday, bestCurrent, bestAllTime, leadHabitName, nextMilestone, milestonePct };
  }, [active, todayKey]);

  // Tactile ripple pulse whenever today's completed count increases
  const prevDoneRef = useRef(stats.doneToday);
  const [pulseKey, setPulseKey] = useState(0);
  useEffect(() => {
    if (stats.doneToday > prevDoneRef.current) {
      setPulseKey((k) => k + 1);
    }
    prevDoneRef.current = stats.doneToday;
  }, [stats.doneToday]);

  // SVG radial ring math
  const r = 28;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - stats.pctToday / 100);

  const boostCopy =
    stats.total === 0
      ? `Start 2027 strong — add one ${spaceLabel.toLowerCase()} habit to ignite your streak.`
      : stats.doneToday === stats.total && stats.total > 0
      ? `Perfect day locked in. Every ${spaceLabel.toLowerCase()} habit checked off.`
      : stats.bestCurrent > 0
      ? `${stats.nextMilestone - stats.bestCurrent} day${stats.nextMilestone - stats.bestCurrent === 1 ? '' : 's'} to your ${stats.nextMilestone}d milestone${stats.leadHabitName ? ` (${stats.leadHabitName})` : ''}.`
      : stats.doneToday > 0
      ? `${stats.total - stats.doneToday} left today to close the ring.`
      : `Day momentum is waiting — check off one habit to light today's ring.`;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
      {/* Subtle breathing ambient glow behind ring */}
      <div
        className="animate-glow-breath pointer-events-none absolute -top-10 -left-10 h-36 w-36 rounded-full blur-3xl"
        style={{ backgroundColor: accent }}
      />

      <div className="relative flex items-center gap-4 sm:gap-5">
        {/* Animated radial ring + ripple */}
        <div className="relative flex h-[72px] w-[72px] shrink-0 items-center justify-center">
          {pulseKey > 0 && (
            <span
              key={pulseKey}
              className="animate-ring-ripple pointer-events-none absolute inset-0 rounded-full border-2"
              style={{ borderColor: accent }}
            />
          )}
          <svg viewBox="0 0 72 72" className="h-[72px] w-[72px] -rotate-90">
            <circle
              cx="36"
              cy="36"
              r={r}
              fill="none"
              stroke="rgba(160,160,170,0.16)"
              strokeWidth="5"
            />
            <circle
              cx="36"
              cy="36"
              r={r}
              fill="none"
              stroke={accent}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 680ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {stats.pctToday === 100 && stats.total > 0 ? (
              <Sparkles className="animate-check h-4 w-4" style={{ color: accent }} />
            ) : (
              <span className="tabular text-[14px] font-semibold text-[#F4F4F5]">
                {stats.total > 0 ? `${stats.pctToday}%` : '0%'}
              </span>
            )}
          </div>
        </div>

        {/* Copy + Next Streak Milestone */}
        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                <Flame className="h-4 w-4" style={{ color: accent }} />
                <span className="tabular">{stats.bestCurrent}d</span> streak
              </span>
              {stats.bestAllTime > 0 && (
                <span className="tabular text-[11.5px] text-[#71717A]">
                  · Best {stats.bestAllTime}d
                </span>
              )}
            </div>
            <span className="tabular text-[11.5px] font-medium text-[#A1A1AA]">
              {stats.doneToday}/{stats.total} today
            </span>
          </div>

          <p className="text-[12.5px] leading-snug text-[#A1A1AA]">{boostCopy}</p>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10.5px] text-[#71717A]">
              <span>Next milestone</span>
              <span className="tabular">
                {stats.bestCurrent} / {stats.nextMilestone} days
              </span>
            </div>
            <ProgressBar value={Math.max(stats.bestCurrent > 0 ? 4 : 0, stats.milestonePct)} color={accent} height={3} />
          </div>
        </div>
      </div>
    </section>
  );
};
