import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Flame,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import type { DomainSpace, NavTab, PriorityLevel, ResolvedSlot, Task } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import {
  addDays,
  formatCurrency,
  formatFullDate,
  formatReadableDate,
  getCountdownLabel,
  getMonthKey,
  toDateKey,
} from '../../utils/dates';
import { formatTimeRange, resolveDaySlots } from '../../utils/slots';
import { buildGoogleCalendarEventUrl } from '../../utils/gcal';
import { computeFinanceSummary, computeHabitStreaks } from '../../utils/metrics';
import { ProgressBar } from '../ui/ProgressBar';
import { CompletionGraph } from '../ui/CompletionGraph';
import { DailyQuoteCard } from '../ui/DailyQuoteCard';
import { WorkModeStrip } from '../daily/WorkModeStrip';
import { EndOfDayCard } from '../daily/EndOfDayCard';
import { Sheet } from '../ui/Sheet';
import { WeeklySlotsSheet } from '../calendar/WeeklySlotsSheet';
import { DaySlotOverrideSheet } from '../calendar/DaySlotOverrideSheet';
import { ActivityCheckInModal } from '../coach/ActivityCheckInModal';
import type { Habit } from '../../types/models';

interface TodayViewProps {
  space: DomainSpace;
  onNavigateTab: (tab: NavTab) => void;
}

export const TodayView: React.FC<TodayViewProps> = ({ space, onNavigateTab }) => {
  const {
    state,
    getSpaceData,
    getAccentColor,
    addTask,
    toggleTask,
    updateTask,
    deleteTask,
    upsertBodyLog,
    notify,
  } = useAppStore();

  const todayKey = toDateKey();
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [inlineTitle, setInlineTitle] = useState('');
  const [inlinePriority, setInlinePriority] = useState<PriorityLevel>('medium');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [bodySheetOpen, setBodySheetOpen] = useState(false);
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [adjustingSlot, setAdjustingSlot] = useState<ResolvedSlot | null>(null);
  const [checkInHabit, setCheckInHabit] = useState<Habit | null>(null);

  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const categories = state.settings.categories[space];
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  const dayTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.date === selectedDate)
        .sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          if (Boolean(a.isTopPriority) !== Boolean(b.isTopPriority)) return a.isTopPriority ? -1 : 1;
          const pRank = { high: 0, medium: 1, low: 2 };
          if (pRank[a.priority] !== pRank[b.priority]) return pRank[a.priority] - pRank[b.priority];
          return (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99');
        }),
    [data.tasks, selectedDate]
  );

  const topTasks = dayTasks.filter((t) => t.isTopPriority);
  const regularTasks = dayTasks.filter((t) => !t.isTopPriority);
  const completedCount = dayTasks.filter((t) => t.completed).length;

  const dayEvents = useMemo(
    () =>
      data.events
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99')),
    [data.events, selectedDate]
  );

  const daySlots = useMemo(
    () => resolveDaySlots(space, data, selectedDate, false),
    [space, data, selectedDate]
  );

  const activeHabits = data.habits.filter((h) => !h.archived);
  const habitsDone = activeHabits.filter((h) => h.completedDates.includes(selectedDate)).length;

  const monthKey = getMonthKey(selectedDate);
  const monthFinance = computeFinanceSummary(
    data.transactions.filter((t) => getMonthKey(t.date) === monthKey)
  );

  const activeProjects = data.projects
    .filter((p) => p.status === 'active')
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'))
    .slice(0, 3);

  const todayBodyLog = state.personal.bodyLogs.find((b) => b.date === selectedDate);
  const dayWorkouts = state.personal.workouts.filter((w) => w.date === selectedDate);

  const handleInlineAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inlineTitle.trim();
    if (!clean) return;
    addTask(space, {
      title: clean,
      date: selectedDate,
      priority: inlinePriority,
      categoryId: categories[0]?.id || '',
      isTopPriority: inlinePriority === 'high' && topTasks.length < 3,
    });
    setInlineTitle('');
    setInlinePriority('medium');
  };

  const isToday = selectedDate === todayKey;

  return (
    <div className="animate-view space-y-8">
      {/* Header + Date Switcher */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
            <span className="text-[11px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              {space === 'work' ? 'Work Space' : 'Personal Space'}
            </span>
          </div>
          <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">
            {isToday ? 'Today' : formatReadableDate(selectedDate, { weekday: 'long', month: 'short', day: 'numeric' })}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">{formatFullDate(selectedDate)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedDate === todayKey && (
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(todayKey, 1))}
              className="rounded-xl border border-white/[0.08] px-3 py-2 text-[12px] font-medium text-[#D4D4D8] transition hover:border-white/16"
            >
              Plan Tomorrow
            </button>
          )}
          <button
            type="button"
            onClick={() => setSlotsOpen(true)}
            aria-label="Weekly Slots"
            title="Manage weekly fixed slots"
            className="flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] px-2.5 text-[12px] text-[#A1A1AA] transition hover:border-white/16 hover:text-[#F4F4F5]"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Slots</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDays(d, -1))}
            aria-label="Previous day"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] text-[#A1A1AA] transition hover:border-white/16 hover:text-[#F4F4F5]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="rounded-xl border border-white/[0.08] px-3 py-2 text-[12px] font-medium text-[#D4D4D8] transition hover:border-white/16"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelectedDate((d) => addDays(d, 1))}
            aria-label="Next day"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] text-[#A1A1AA] transition hover:border-white/16 hover:text-[#F4F4F5]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Daily Morning Quote */}
      <DailyQuoteCard accent={accent} compact />

      {/* Constant Mon–Fri Office / WFH / Leave toggle inside Work */}
      {space === 'work' && <WorkModeStrip dateKey={selectedDate} />}

      {/* Fast inline task entry */}
      <form onSubmit={handleInlineAdd} className="flex items-center gap-2 rounded-2xl border border-white/[0.09] bg-[#111114] px-3.5 py-2 transition focus-within:border-white/20">
        <Plus className="h-4 w-4 shrink-0 text-[#52525B]" />
        <input
          type="text"
          value={inlineTitle}
          onChange={(e) => setInlineTitle(e.target.value)}
          placeholder={
            space === 'work'
              ? 'Add a work priority or task...'
              : 'Add a personal task or intention...'
          }
          className="w-full bg-transparent py-1.5 text-[14.5px] text-[#F4F4F5] placeholder-[#52525B] outline-none"
        />
        <select
          value={inlinePriority}
          onChange={(e) => setInlinePriority(e.target.value as PriorityLevel)}
          aria-label="Priority"
          className="rounded-lg bg-transparent px-1.5 py-1 text-[11.5px] font-medium text-[#71717A] outline-none hover:text-[#D4D4D8]"
        >
          <option value="high" className="bg-[#111114]">High</option>
          <option value="medium" className="bg-[#111114]">Med</option>
          <option value="low" className="bg-[#111114]">Low</option>
        </select>
        <button
          type="submit"
          disabled={!inlineTitle.trim()}
          className="rounded-xl bg-[#F4F4F5] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#09090B] transition disabled:opacity-25"
        >
          Add
        </button>
      </form>

      {/* Quiet Progress Strip */}
      <section className="grid grid-cols-3 gap-4 border-b border-white/[0.06] pb-6">
        <div>
          <div className="text-[11px] text-[#71717A]">Tasks done</div>
          <div className="tabular mt-1 text-[19px] font-semibold text-[#F4F4F5]">
            {dayTasks.length > 0 ? `${completedCount}/${dayTasks.length}` : '0'}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#71717A]">Habits</div>
          <div className="tabular mt-1 text-[19px] font-semibold text-[#F4F4F5]">
            {activeHabits.length > 0 ? `${habitsDone}/${activeHabits.length}` : '0'}
          </div>
        </div>
        <button type="button" onClick={() => onNavigateTab('finances')} className="text-left transition hover:opacity-80">
          <div className="text-[11px] text-[#71717A]">Month net</div>
          <div className="tabular mt-1 text-[19px] font-semibold text-[#F4F4F5]">
            {monthFinance.income > 0 || monthFinance.expense > 0
              ? formatCurrency(monthFinance.net, state.settings.currency)
              : '—'}
          </div>
        </button>
      </section>

      {/* Priorities & Tasks */}
      <section className="space-y-6">
        {topTasks.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              Top Priorities
            </h2>
            <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
              {topTasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  accent={accent}
                  categoryLabel={catMap.get(t.categoryId)}
                  onToggle={() => toggleTask(space, t.id)}
                  onEdit={() => setEditingTask(t)}
                  onPin={() => updateTask(space, t.id, { isTopPriority: !t.isTopPriority })}
                />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              {topTasks.length > 0 ? 'Other Tasks' : 'Tasks & Priorities'}
            </h2>
            {dayTasks.length > 0 && (
              <span className="tabular text-[11.5px] text-[#52525B]">
                {Math.round((completedCount / dayTasks.length) * 100)}% complete
              </span>
            )}
          </div>

          {dayTasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.08] px-5 py-8 text-center text-[13px] text-[#71717A]">
              No tasks scheduled for {isToday ? 'today' : formatReadableDate(selectedDate)}. Use the input above to plan your day.
            </div>
          ) : regularTasks.length > 0 ? (
            <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
              {regularTasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  accent={accent}
                  categoryLabel={catMap.get(t.categoryId)}
                  onToggle={() => toggleTask(space, t.id)}
                  onEdit={() => setEditingTask(t)}
                  onPin={() => updateTask(space, t.id, { isTopPriority: !t.isTopPriority })}
                />
              ))}
            </div>
          ) : null}
        </div>
      </section>

      {/* Habits Quick Check-off */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            Daily Habits
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('habits')}
            className="text-[12px] text-[#71717A] transition hover:text-[#F4F4F5]"
          >
            Manage
          </button>
        </div>
        {activeHabits.length === 0 ? (
          <button
            type="button"
            onClick={() => onNavigateTab('habits')}
            className="w-full rounded-2xl border border-dashed border-white/[0.08] px-5 py-5 text-left text-[13px] text-[#71717A] transition hover:border-white/16 hover:text-[#A1A1AA]"
          >
            + Add your first {space} habit to track daily consistency and streaks.
          </button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {activeHabits.map((h) => {
              const done = h.completedDates.includes(selectedDate);
              const streak = computeHabitStreaks(h, todayKey).currentStreak;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setCheckInHabit(h)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] font-medium transition active:scale-[0.97] ${
                    done
                      ? 'border-transparent text-[#09090B]'
                      : 'border-white/[0.09] bg-[#111114] text-[#D4D4D8] hover:border-white/20'
                  }`}
                  style={done ? { backgroundColor: accent } : undefined}
                >
                  {done && <Check className="animate-check h-3.5 w-3.5 stroke-[2.6]" />}
                  <span>{h.name}</span>
                  {h.logsByDate?.[selectedDate] && (
                    <span className="tabular text-[11px] opacity-80">
                      {h.logsByDate[selectedDate].value}{h.logsByDate[selectedDate].unit}
                    </span>
                  )}
                  {streak > 0 && (
                    <span
                      className={`tabular inline-flex items-center gap-0.5 text-[11px] ${
                        done ? 'text-[#09090B]/70' : 'text-[#71717A]'
                      }`}
                    >
                      <Flame className="h-3 w-3" />
                      {streak}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Personal Daily Health & Body Quick Check-in */}
      {space === 'personal' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              Body, Sleep & Nutrition
            </h2>
            <button
              type="button"
              onClick={() => setBodySheetOpen(true)}
              className="text-[12px] text-[#A1A1AA] transition hover:text-[#F4F4F5]"
            >
              {todayBodyLog ? 'Edit check-in' : '+ Log check-in'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <QuickStat
              label="Sleep"
              value={todayBodyLog?.sleepHours != null ? `${todayBodyLog.sleepHours}h` : '—'}
              onClick={() => setBodySheetOpen(true)}
            />
            <QuickStat
              label="Weight"
              value={
                todayBodyLog?.weight != null
                  ? `${todayBodyLog.weight} ${state.settings.weightUnit}`
                  : '—'
              }
              onClick={() => setBodySheetOpen(true)}
            />
            <QuickStat
              label="Protein / Cal"
              value={
                todayBodyLog?.proteinGrams != null || todayBodyLog?.calories != null
                  ? `${todayBodyLog?.proteinGrams ?? '—'}g · ${todayBodyLog?.calories ?? '—'}`
                  : '—'
              }
              onClick={() => setBodySheetOpen(true)}
            />
            <QuickStat
              label="Workouts"
              value={dayWorkouts.length > 0 ? `${dayWorkouts.length} logged` : '—'}
              onClick={() => onNavigateTab('logs')}
            />
          </div>
        </section>
      )}

      {/* Schedule & Fixed Slots for the day */}
      {(daySlots.length > 0 || dayEvents.length > 0) && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              Fixed Slots &amp; Schedule
            </h2>
            <button
              type="button"
              onClick={() => setSlotsOpen(true)}
              className="text-[12px] text-[#71717A] transition hover:text-[#F4F4F5]"
            >
              Edit week
            </button>
          </div>
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
            {daySlots.map((slot) => (
              <div key={slot.slotId} className="flex items-center gap-3 py-3">
                <div className="h-7 w-[3px] shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                <button
                  type="button"
                  onClick={() => setAdjustingSlot(slot)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[14px] font-medium text-[#E4E4E7]">{slot.title}</span>
                    {slot.isOverridden && (
                      <span className="rounded-full border border-white/15 px-1.5 py-0.5 text-[10px] text-[#D4D4D8]">
                        Adjusted
                      </span>
                    )}
                    {slot.hasConflict && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#D4A76A]/15 px-1.5 py-0.5 text-[10px] text-[#E3C08C]">
                        <AlertCircle className="h-2.5 w-2.5" />
                        Overlap
                      </span>
                    )}
                  </div>
                  <div className="tabular text-[11.5px] text-[#71717A]">
                    {formatTimeRange(slot.startTime, slot.endTime)}
                  </div>
                </button>
                <a
                  href={buildGoogleCalendarEventUrl({
                    title: slot.title,
                    date: slot.date,
                    startTime: slot.startTime,
                    endTime: slot.endTime,
                    notes: slot.notes,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open in Google Calendar"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition hover:bg-white/6 hover:text-[#F4F4F5]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
            {dayEvents.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-medium text-[#E4E4E7]">{ev.title}</div>
                  {ev.notes && <div className="truncate text-[12px] text-[#71717A]">{ev.notes}</div>}
                </div>
                {(ev.startTime || ev.endTime) && (
                  <div className="tabular flex shrink-0 items-center gap-1.5 text-[12px] text-[#A1A1AA]">
                    <Clock className="h-3.5 w-3.5 text-[#52525B]" />
                    {ev.startTime || ''}
                    {ev.endTime ? ` – ${ev.endTime}` : ''}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Projects Snapshot */}
      {activeProjects.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              Active Projects
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('projects')}
              className="text-[12px] text-[#71717A] transition hover:text-[#F4F4F5]"
            >
              All projects
            </button>
          </div>
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
            {activeProjects.map((p) => {
              const pct =
                p.subtasks.length > 0
                  ? Math.round((p.subtasks.filter((s) => s.completed).length / p.subtasks.length) * 100)
                  : 25;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onNavigateTab('projects')}
                  className="flex w-full flex-col gap-2 py-3.5 text-left transition hover:bg-white/[0.015]"
                >
                  <div className="flex items-center justify-between gap-4">
                    <span className="truncate text-[14px] font-medium text-[#E4E4E7]">{p.title}</span>
                    <span className="tabular shrink-0 text-[12px] text-[#71717A]">
                      {getCountdownLabel(p.deadline, todayKey) ?? `${pct}%`}
                    </span>
                  </div>
                  <ProgressBar value={pct} color={accent} height={2} />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* End-of-Day 3 Things Covered Diary Closure */}
      <EndOfDayCard dateKey={selectedDate} />

      {/* Completion Trend Graph (compact, no clutter) */}
      <CompletionGraph
        mode="single"
        title={`${space === 'work' ? 'Work' : 'Personal'} Completion`}
        spaceData={data}
        accent={accent}
        defaultRange="30d"
        defaultMetric="combined"
        showHeatmap={false}
      />

      {/* Edit Task Sheet */}
      {editingTask && (
        <EditTaskSheet
          task={editingTask}
          categories={categories}
          onClose={() => setEditingTask(null)}
          onSave={(patch) => {
            updateTask(space, editingTask.id, patch);
            setEditingTask(null);
            notify('Task updated');
          }}
          onDelete={() => {
            deleteTask(space, editingTask.id);
            setEditingTask(null);
          }}
        />
      )}

      {/* Personal Body Check-in Sheet */}
      {space === 'personal' && (
        <BodyCheckInSheet
          open={bodySheetOpen}
          date={selectedDate}
          unit={state.settings.weightUnit}
          existing={todayBodyLog}
          onClose={() => setBodySheetOpen(false)}
          onSave={(log) => {
            upsertBodyLog(log);
            setBodySheetOpen(false);
            notify('Daily check-in saved');
          }}
        />
      )}

      <WeeklySlotsSheet open={slotsOpen} onClose={() => setSlotsOpen(false)} defaultSpace={space} />
      <DaySlotOverrideSheet
        slot={adjustingSlot}
        onClose={() => setAdjustingSlot(null)}
        onOpenTemplateEditor={() => setSlotsOpen(true)}
      />

      <ActivityCheckInModal
        habit={checkInHabit}
        space={space}
        dateKey={selectedDate}
        onClose={() => setCheckInHabit(null)}
      />
    </div>
  );
};

const TaskRow: React.FC<{
  task: Task;
  accent: string;
  categoryLabel?: string;
  onToggle: () => void;
  onEdit: () => void;
  onPin: () => void;
}> = ({ task, accent, categoryLabel, onToggle, onEdit, onPin }) => (
  <div className="group flex items-center gap-3 py-3.5">
    <button
      type="button"
      onClick={onToggle}
      aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition"
      style={{
        borderColor: task.completed ? accent : 'rgba(255,255,255,0.22)',
        backgroundColor: task.completed ? accent : 'transparent',
      }}
    >
      {task.completed && <Check className="animate-check h-3 w-3 stroke-[2.8] text-[#09090B]" />}
    </button>

    <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
      <div
        className={`truncate text-[14.5px] transition ${
          task.completed ? 'text-[#52525B] line-through' : 'text-[#F4F4F5]'
        }`}
      >
        {task.title}
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#71717A]">
        {categoryLabel && <span>{categoryLabel}</span>}
        {task.dueTime && <span className="tabular">{task.dueTime}</span>}
        {task.priority === 'high' && !task.completed && (
          <span className="text-[#D4D4D8]">High</span>
        )}
      </div>
    </button>

    <button
      type="button"
      onClick={onPin}
      aria-label={task.isTopPriority ? 'Unpin priority' : 'Pin as top priority'}
      className={`p-1 transition ${
        task.isTopPriority ? 'text-[#E4E4E7]' : 'text-[#3F3F46] opacity-70 hover:text-[#A1A1AA]'
      }`}
    >
      <Star className={`h-3.5 w-3.5 ${task.isTopPriority ? 'fill-current' : ''}`} />
    </button>
  </div>
);

const QuickStat: React.FC<{ label: string; value: string; onClick: () => void }> = ({
  label,
  value,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="rounded-xl border border-white/[0.07] bg-[#111114] px-3.5 py-3 text-left transition hover:border-white/16"
  >
    <div className="text-[11px] text-[#71717A]">{label}</div>
    <div className="tabular mt-1 text-[15px] font-medium text-[#E4E4E7]">{value}</div>
  </button>
);

const EditTaskSheet: React.FC<{
  task: Task;
  categories: Array<{ id: string; label: string }>;
  onClose: () => void;
  onSave: (patch: Partial<Task>) => void;
  onDelete: () => void;
}> = ({ task, categories, onClose, onSave, onDelete }) => {
  const [title, setTitle] = useState(task.title);
  const [date, setDate] = useState(task.date);
  const [dueTime, setDueTime] = useState(task.dueTime || '');
  const [priority, setPriority] = useState<PriorityLevel>(task.priority);
  const [categoryId, setCategoryId] = useState(task.categoryId);
  const [isTopPriority, setIsTopPriority] = useState(Boolean(task.isTopPriority));
  const [notes, setNotes] = useState(task.notes || '');

  return (
    <Sheet open onClose={onClose} title="Edit Task">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({
            title: title.trim(),
            date,
            dueTime: dueTime || undefined,
            priority,
            categoryId,
            isTopPriority,
            notes: notes.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className="field" required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Time</label>
            <input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as PriorityLevel)}
              className="field"
            >
              <option value="high" className="bg-[#111114]">High</option>
              <option value="medium" className="bg-[#111114]">Medium</option>
              <option value="low" className="bg-[#111114]">Low</option>
            </select>
          </div>
          <div>
            <label className="field-label">Category</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="field">
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#111114]">
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#A1A1AA]">
          <input
            type="checkbox"
            checked={isTopPriority}
            onChange={(e) => setIsTopPriority(e.target.checked)}
            className="h-4 w-4 rounded accent-white"
          />
          Pin as top priority
        </label>
        <div>
          <label className="field-label">Notes</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="field resize-none"
          />
        </div>
        <div className="flex items-center justify-between pt-2">
          <button type="button" onClick={onDelete} className="btn-danger">
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save
            </button>
          </div>
        </div>
      </form>
    </Sheet>
  );
};

const BodyCheckInSheet: React.FC<{
  open: boolean;
  date: string;
  unit: 'kg' | 'lb';
  existing?: {
    sleepHours?: number;
    energy?: number;
    mood?: number;
    weight?: number;
    calories?: number;
    proteinGrams?: number;
    waterLiters?: number;
    nutritionNotes?: string;
    mindsetNotes?: string;
  };
  onClose: () => void;
  onSave: (log: {
    date: string;
    sleepHours?: number;
    energy?: number;
    mood?: number;
    weight?: number;
    calories?: number;
    proteinGrams?: number;
    waterLiters?: number;
    nutritionNotes?: string;
    mindsetNotes?: string;
  }) => void;
}> = ({ open, date, unit, existing, onClose, onSave }) => {
  const [sleep, setSleep] = useState(existing?.sleepHours?.toString() ?? '');
  const [weight, setWeight] = useState(existing?.weight?.toString() ?? '');
  const [calories, setCalories] = useState(existing?.calories?.toString() ?? '');
  const [protein, setProtein] = useState(existing?.proteinGrams?.toString() ?? '');
  const [water, setWater] = useState(existing?.waterLiters?.toString() ?? '');
  const [energy, setEnergy] = useState(existing?.energy ?? 0);
  const [mood, setMood] = useState(existing?.mood ?? 0);
  const [nutritionNotes, setNutritionNotes] = useState(existing?.nutritionNotes ?? '');
  const [mindsetNotes, setMindsetNotes] = useState(existing?.mindsetNotes ?? '');

  React.useEffect(() => {
    if (!open) return;
    setSleep(existing?.sleepHours?.toString() ?? '');
    setWeight(existing?.weight?.toString() ?? '');
    setCalories(existing?.calories?.toString() ?? '');
    setProtein(existing?.proteinGrams?.toString() ?? '');
    setWater(existing?.waterLiters?.toString() ?? '');
    setEnergy(existing?.energy ?? 0);
    setMood(existing?.mood ?? 0);
    setNutritionNotes(existing?.nutritionNotes ?? '');
    setMindsetNotes(existing?.mindsetNotes ?? '');
  }, [open, existing, date]);

  const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

  return (
    <Sheet open={open} onClose={onClose} title="Daily Check-in" subtitle={formatReadableDate(date)}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            date,
            sleepHours: num(sleep),
            weight: num(weight),
            calories: num(calories),
            proteinGrams: num(protein),
            waterLiters: num(water),
            energy: energy || undefined,
            mood: mood || undefined,
            nutritionNotes: nutritionNotes.trim() || undefined,
            mindsetNotes: mindsetNotes.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Sleep (hours)</label>
            <input type="number" step="0.1" inputMode="decimal" value={sleep} onChange={(e) => setSleep(e.target.value)} className="field tabular" placeholder="7.5" />
          </div>
          <div>
            <label className="field-label">Bodyweight ({unit})</label>
            <input type="number" step="0.1" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="field tabular" placeholder="0" />
          </div>
          <div>
            <label className="field-label">Calories</label>
            <input type="number" inputMode="numeric" value={calories} onChange={(e) => setCalories(e.target.value)} className="field tabular" placeholder="kcal" />
          </div>
          <div>
            <label className="field-label">Protein (g)</label>
            <input type="number" inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} className="field tabular" placeholder="g" />
          </div>
        </div>
        <div>
          <label className="field-label">Water (L)</label>
          <input type="number" step="0.1" inputMode="decimal" value={water} onChange={(e) => setWater(e.target.value)} className="field tabular" placeholder="e.g. 3.0" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <ScalePicker label="Energy" value={energy} onChange={setEnergy} />
          <ScalePicker label="Mood" value={mood} onChange={setMood} />
        </div>
        <div>
          <label className="field-label">Nutrition note</label>
          <textarea rows={2} value={nutritionNotes} onChange={(e) => setNutritionNotes(e.target.value)} className="field resize-none" placeholder="Meals or highlights..." />
        </div>
        <div>
          <label className="field-label">Mindset / reflection</label>
          <textarea rows={2} value={mindsetNotes} onChange={(e) => setMindsetNotes(e.target.value)} className="field resize-none" placeholder="Focus, discipline, gratitude..." />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </Sheet>
  );
};

const ScalePicker: React.FC<{ label: string; value: number; onChange: (n: number) => void }> = ({
  label,
  value,
  onChange,
}) => (
  <div>
    <label className="field-label">{label} (1–5)</label>
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(value === n ? 0 : n)}
          className={`tabular flex h-9 flex-1 items-center justify-center rounded-lg border text-[13px] font-medium transition ${
            value === n
              ? 'border-white/30 bg-[#F4F4F5] text-[#09090B]'
              : 'border-white/[0.08] bg-[#17171B] text-[#71717A] hover:text-[#E4E4E7]'
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  </div>
);
