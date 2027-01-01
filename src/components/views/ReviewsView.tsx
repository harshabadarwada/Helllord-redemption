import React, { useEffect, useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DomainSpace, ReviewPeriod } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import {
  formatCurrency,
  formatMonthLabel,
  getISOWeekKey,
  getISOWeekRangeFromKey,
  getMonthKey,
  getYearFromKey,
  toDateKey,
} from '../../utils/dates';
import { computeFinanceSummary } from '../../utils/metrics';
import { Segmented } from '../ui/Segmented';
import { YearEndReport } from '../ui/YearEndReport';

export const ReviewsView: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const { state, getSpaceData, upsertReview, deleteReview } = useAppStore();
  const data = getSpaceData(space);
  const todayKey = toDateKey();

  const [period, setPeriod] = useState<ReviewPeriod>('weekly');
  const [periodKey, setPeriodKey] = useState(getISOWeekKey(todayKey));
  const [wins, setWins] = useState('');
  const [lessons, setLessons] = useState('');
  const [nextFocus, setNextFocus] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(0);

  useEffect(() => {
    if (period === 'weekly') setPeriodKey(getISOWeekKey(todayKey));
    else if (period === 'monthly') setPeriodKey(getMonthKey(todayKey));
    else setPeriodKey(String(state.settings.activeYear));
  }, [period, todayKey, state.settings.activeYear]);

  const existing = useMemo(
    () => data.reviews.find((r) => r.period === period && r.periodKey === periodKey) || null,
    [data.reviews, period, periodKey]
  );

  useEffect(() => {
    setWins(existing?.wins ?? '');
    setLessons(existing?.lessons ?? '');
    setNextFocus(existing?.nextFocus ?? '');
    setNotes(existing?.gratitudeOrNotes ?? '');
    setRating(existing?.rating ?? 0);
  }, [existing, period, periodKey]);

  // Real data snapshot for the selected period
  const snapshot = useMemo(() => {
    let inRange: (dateKey: string) => boolean;
    if (period === 'weekly') {
      const { start, end } = getISOWeekRangeFromKey(periodKey);
      inRange = (d) => d >= start && d <= end;
    } else if (period === 'monthly') {
      inRange = (d) => getMonthKey(d) === periodKey;
    } else {
      const y = Number(periodKey);
      inRange = (d) => getYearFromKey(d) === y;
    }

    const tasks = data.tasks.filter((t) => inRange(t.date));
    const tasksDone = tasks.filter((t) => t.completed).length;
    const habitChecks = data.habits.reduce(
      (sum, h) => sum + h.completedDates.filter(inRange).length,
      0
    );
    const fin = computeFinanceSummary(data.transactions.filter((t) => inRange(t.date)));
    const logsCount = data.growthLogs.filter((l) => inRange(l.date)).length;
    const workoutsCount =
      space === 'personal' ? state.personal.workouts.filter((w) => inRange(w.date)).length : 0;

    return { tasksDone, tasksTotal: tasks.length, habitChecks, fin, logsCount, workoutsCount };
  }, [period, periodKey, data, space, state.personal.workouts]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    upsertReview(space, {
      period,
      periodKey,
      wins: wins.trim(),
      lessons: lessons.trim(),
      nextFocus: nextFocus.trim(),
      gratitudeOrNotes: notes.trim() || undefined,
      rating: rating || undefined,
    });
  };

  const savedHistory = useMemo(
    () =>
      data.reviews
        .filter((r) => r.period === period)
        .sort((a, b) => b.periodKey.localeCompare(a.periodKey)),
    [data.reviews, period]
  );

  const labelForKey = (p: ReviewPeriod, key: string) =>
    p === 'monthly' && /^\d{4}-\d{2}$/.test(key) ? formatMonthLabel(key) : key;

  return (
    <div className="animate-view space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">Reviews</h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            Structured {space} reflections backed by your real logged data.
          </p>
        </div>
        <Segmented
          options={[
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
            { value: 'yearly', label: 'Yearly' },
          ]}
          value={period}
          onChange={(v) => setPeriod(v as ReviewPeriod)}
          size="sm"
        />
      </header>

      {/* Period Picker */}
      <div className="flex items-center justify-between gap-3">
        <div className="text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
          Period
        </div>
        {period === 'monthly' ? (
          <input
            type="month"
            value={periodKey}
            onChange={(e) => setPeriodKey(e.target.value)}
            className="tabular rounded-xl border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[13px] text-[#F4F4F5] outline-none"
          />
        ) : period === 'yearly' ? (
          <span className="tabular rounded-xl border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[13px] text-[#F4F4F5]">
            {state.settings.activeYear}
          </span>
        ) : (
          <input
            type="week"
            value={periodKey}
            onChange={(e) => setPeriodKey(e.target.value)}
            className="tabular rounded-xl border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[13px] text-[#F4F4F5] outline-none"
          />
        )}
      </div>

      {/* Auto-pulled period snapshot */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Tasks completed" value={`${snapshot.tasksDone}/${snapshot.tasksTotal}`} />
        <Stat label="Habit check-ins" value={String(snapshot.habitChecks)} />
        <Stat
          label="Net cashflow"
          value={
            snapshot.fin.income > 0 || snapshot.fin.expense > 0
              ? formatCurrency(snapshot.fin.net, state.settings.currency)
              : '—'
          }
        />
        <Stat
          label={space === 'personal' ? 'Workouts' : 'Skills & wins'}
          value={String(space === 'personal' ? snapshot.workoutsCount : snapshot.logsCount)}
        />
      </section>

      {/* Full Year-End Data Summary when Yearly tab is selected */}
      {period === 'yearly' && <YearEndReport space={space} year={state.settings.activeYear} />}

      {/* Reflection Editor */}
      <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="tabular text-[15px] font-semibold text-[#F4F4F5]">
            {labelForKey(period, periodKey)} · {existing ? 'Saved' : 'Draft'}
          </h2>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(rating === n ? 0 : n)}
                className={`tabular flex h-7 w-7 items-center justify-center rounded-lg border text-[12px] font-medium transition ${
                  rating === n
                    ? 'border-white/30 bg-[#F4F4F5] text-[#09090B]'
                    : 'border-white/[0.07] text-[#71717A] hover:text-[#E4E4E7]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label">Wins & highlights</label>
          <textarea
            rows={3}
            value={wins}
            onChange={(e) => setWins(e.target.value)}
            placeholder="What went well? What are you proud of?"
            className="field resize-none"
          />
        </div>
        <div>
          <label className="field-label">Lessons & friction</label>
          <textarea
            rows={3}
            value={lessons}
            onChange={(e) => setLessons(e.target.value)}
            placeholder="What slowed you down or needs adjustment?"
            className="field resize-none"
          />
        </div>
        <div>
          <label className="field-label">Focus for next {period === 'weekly' ? 'week' : period === 'monthly' ? 'month' : 'year'}</label>
          <textarea
            rows={2}
            value={nextFocus}
            onChange={(e) => setNextFocus(e.target.value)}
            placeholder="Top 1–3 priorities moving forward..."
            className="field resize-none"
          />
        </div>
        <div>
          <label className="field-label">Additional notes (optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Mindset, gratitude, or context..."
            className="field resize-none"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          {existing ? (
            <button
              type="button"
              onClick={() => deleteReview(space, existing.id)}
              className="btn-danger px-3 py-2 text-[12.5px]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn-primary">
            Save Review
          </button>
        </div>
      </form>

      {/* Past Reviews */}
      {savedHistory.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            Past {period} reviews
          </h2>
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
            {savedHistory.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setPeriodKey(r.periodKey)}
                className="flex w-full items-center justify-between gap-4 py-3.5 text-left transition hover:bg-white/[0.02]"
              >
                <div className="min-w-0">
                  <div className="tabular text-[14px] font-medium text-[#E4E4E7]">
                    {labelForKey(r.period, r.periodKey)}
                  </div>
                  <div className="truncate text-[12px] text-[#71717A]">
                    {r.wins || r.nextFocus || r.lessons || 'Saved reflection'}
                  </div>
                </div>
                {r.rating != null && (
                  <span className="tabular shrink-0 rounded-full border border-white/[0.08] px-2.5 py-0.5 text-[11.5px] text-[#A1A1AA]">
                    {r.rating}/5
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl border border-white/[0.07] bg-[#111114] px-4 py-3">
    <div className="text-[11px] text-[#71717A]">{label}</div>
    <div className="tabular mt-1 text-[17px] font-semibold text-[#F4F4F5]">{value}</div>
  </div>
);
