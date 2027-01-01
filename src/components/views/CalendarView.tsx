import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { DomainSpace, ResolvedSlot, ViewSpace } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import {
  addDays,
  formatMonthLabel,
  formatReadableDate,
  getMonthCalendarGrid,
  getMonthKey,
  getWeekDates,
  shiftMonth,
  toDateKey,
} from '../../utils/dates';
import { formatTimeRange, resolveDaySlots } from '../../utils/slots';
import { buildGoogleCalendarEventUrl } from '../../utils/gcal';
import { Segmented } from '../ui/Segmented';
import { WeeklySlotsSheet } from '../calendar/WeeklySlotsSheet';
import { DaySlotOverrideSheet } from '../calendar/DaySlotOverrideSheet';
import { GoogleCalendarSheet } from '../calendar/GoogleCalendarSheet';

type CalendarMode = 'day' | 'week' | 'month';

interface CalendarViewProps {
  space: ViewSpace;
  onQuickAddForDate: (dateKey: string, kind: 'task' | 'event') => void;
}

type AgendaItem =
  | {
      id: string;
      space: DomainSpace;
      kind: 'slot';
      title: string;
      time: string;
      endTime: string;
      notes?: string;
      slot: ResolvedSlot;
    }
  | {
      id: string;
      space: DomainSpace;
      kind: 'task' | 'event' | 'deadline';
      title: string;
      time?: string;
      endTime?: string;
      notes?: string;
      completed?: boolean;
      source?: 'local' | 'gcal';
    };

export const CalendarView: React.FC<CalendarViewProps> = ({ space, onQuickAddForDate }) => {
  const {
    state,
    getAccentColor,
    gcalConnected,
    gcalSyncing,
    toggleTask,
    deleteTask,
    deleteEvent,
    clearSlotOverride,
  } = useAppStore();

  const todayKey = toDateKey();
  const tomorrowKey = addDays(todayKey, 1);

  const [mode, setMode] = useState<CalendarMode>('week');
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [monthKey, setMonthKey] = useState(getMonthKey(todayKey));
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [gcalOpen, setGcalOpen] = useState(false);
  const [adjustingSlot, setAdjustingSlot] = useState<ResolvedSlot | null>(null);

  const weekStartsOn = state.settings.weekStartsOn;
  const workAccent = getAccentColor('work');
  const personalAccent = getAccentColor('personal');

  const activeSpaces: DomainSpace[] = space === 'life' ? ['work', 'personal'] : [space];
  const [y, m] = monthKey.split('-').map(Number);
  const grid = useMemo(() => getMonthCalendarGrid(y, m - 1, weekStartsOn), [y, m, weekStartsOn]);
  const weekDates = useMemo(() => getWeekDates(selectedDate, weekStartsOn), [selectedDate, weekStartsOn]);

  const getAgendaForDate = (dateKey: string, includeSkipped = false): AgendaItem[] => {
    const items: AgendaItem[] = [];
    for (const sp of activeSpaces) {
      const data = sp === 'work' ? state.work : state.personal;
      const slots = resolveDaySlots(sp, data, dateKey, includeSkipped);
      for (const s of slots) {
        items.push({
          id: `${s.slotId}-${dateKey}`,
          space: sp,
          kind: 'slot',
          title: s.title,
          time: s.startTime,
          endTime: s.endTime,
          notes: s.notes,
          slot: s,
        });
      }
      for (const e of data.events) {
        if (e.date === dateKey) {
          items.push({
            id: e.id,
            space: sp,
            kind: 'event',
            title: e.title,
            time: e.startTime,
            endTime: e.endTime,
            notes: e.notes,
            source: e.source,
          });
        }
      }
      for (const t of data.tasks) {
        if (t.date === dateKey) {
          items.push({
            id: t.id,
            space: sp,
            kind: 'task',
            title: t.title,
            time: t.dueTime,
            completed: t.completed,
            notes: t.notes,
          });
        }
      }
      for (const p of data.projects) {
        if (p.deadline === dateKey && p.status !== 'done') {
          items.push({
            id: p.id,
            space: sp,
            kind: 'deadline',
            title: `Deadline: ${p.title}`,
          });
        }
      }
    }
    return items.sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  };

  const weekdayLabels =
    weekStartsOn === 1
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const shiftPeriod = (dir: -1 | 1) => {
    if (mode === 'month') {
      const next = shiftMonth(monthKey, dir);
      setMonthKey(next);
      setSelectedDate(`${next}-01`);
    } else if (mode === 'week') {
      const next = addDays(selectedDate, dir * 7);
      setSelectedDate(next);
      setMonthKey(getMonthKey(next));
    } else {
      const next = addDays(selectedDate, dir);
      setSelectedDate(next);
      setMonthKey(getMonthKey(next));
    }
  };

  const selectedItems = useMemo(
    () => getAgendaForDate(selectedDate, true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, space, state.work, state.personal]
  );

  const totalWeeklySlots = state.work.weeklySlots.length + state.personal.weeklySlots.length;

  return (
    <div className="animate-view space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">
              Calendar
            </h1>
            <p className="mt-0.5 text-[13px] text-[#71717A]">
              {space === 'life'
                ? 'Combined Work & Personal schedule with fixed weekly slots.'
                : `${space === 'work' ? 'Work' : 'Personal'} fixed slots, events, tasks & deadlines.`}
            </p>
          </div>

          <Segmented
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
            ]}
            value={mode}
            onChange={setMode}
            size="sm"
          />
        </div>

        {/* Action Strip: Weekly Slots, Plan Tomorrow, Google Calendar */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setSlotsOpen(true)}
            className="btn-ghost shrink-0 px-3 py-1.5 text-[12.5px] text-[#E4E4E7]"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Weekly Slots
            {totalWeeklySlots > 0 && (
              <span className="tabular ml-0.5 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px]">
                {totalWeeklySlots}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedDate(tomorrowKey);
              setMonthKey(getMonthKey(tomorrowKey));
              setMode('day');
            }}
            className={`btn-ghost shrink-0 px-3 py-1.5 text-[12.5px] ${
              selectedDate === tomorrowKey ? 'border-white/25 bg-white/[0.06] text-[#F4F4F5]' : ''
            }`}
          >
            Plan Tomorrow
          </button>

          <button
            type="button"
            onClick={() => setGcalOpen(true)}
            className="btn-ghost shrink-0 px-3 py-1.5 text-[12.5px]"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${gcalConnected ? 'bg-[#A9BCA9]' : 'bg-[#52525B]'}`}
            />
            {gcalSyncing ? (
              <RefreshCw className="h-3 w-3 animate-spin" />
            ) : (
              <span>GCal {gcalConnected ? 'Synced' : 'Link'}</span>
            )}
          </button>
        </div>
      </header>

      {/* Period Navigation */}
      <div className="flex items-center justify-between">
        <div className="tabular text-[17px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          {mode === 'month'
            ? formatMonthLabel(monthKey)
            : mode === 'week'
            ? `${formatReadableDate(weekDates[0], { month: 'short', day: 'numeric' })} – ${formatReadableDate(weekDates[6], { month: 'short', day: 'numeric' })}`
            : formatReadableDate(selectedDate, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedDate(todayKey);
              setMonthKey(getMonthKey(todayKey));
            }}
            className="rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-[12px] font-medium text-[#D4D4D8] hover:border-white/16"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label="Next"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* MONTH VIEW */}
      {mode === 'month' && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#111114] p-3 sm:p-4">
          <div className="mb-2 grid grid-cols-7 text-center">
            {weekdayLabels.map((d) => (
              <div
                key={d}
                className="py-1 text-[11px] font-medium tracking-[0.04em] text-[#52525B] uppercase"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map(({ dateKey, inMonth }) => {
              const items = getAgendaForDate(dateKey, false);
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayKey;
              const dayNum = Number(dateKey.slice(8, 10));
              const hasWork = items.some((i) => i.space === 'work');
              const hasPersonal = items.some((i) => i.space === 'personal');

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDate(dateKey)}
                  className={`relative flex min-h-[48px] flex-col items-center justify-between rounded-xl p-1.5 transition sm:min-h-[68px] sm:items-start sm:p-2 ${
                    isSelected ? 'bg-white/[0.10] ring-1 ring-white/25' : 'hover:bg-white/[0.04]'
                  } ${!inMonth ? 'opacity-35' : ''}`}
                >
                  <span
                    className={`tabular flex h-6 w-6 items-center justify-center rounded-full text-[12.5px] font-medium ${
                      isToday ? 'bg-[#F4F4F5] font-semibold text-[#09090B]' : 'text-[#D4D4D8]'
                    }`}
                  >
                    {dayNum}
                  </span>

                  <div className="mt-1 hidden w-full space-y-0.5 sm:block">
                    {items.slice(0, 2).map((item) => (
                      <div
                        key={`${item.kind}-${item.id}`}
                        className={`truncate rounded px-1 py-0.5 text-left text-[10px] ${
                          item.kind === 'task' && item.completed
                            ? 'text-[#52525B] line-through'
                            : 'text-[#D4D4D8]'
                        }`}
                        style={{
                          backgroundColor:
                            item.space === 'work'
                              ? 'rgba(159,180,204,0.12)'
                              : 'rgba(169,188,169,0.12)',
                        }}
                      >
                        {item.kind === 'slot' ? `${item.time} ` : ''}
                        {item.title}
                      </div>
                    ))}
                    {items.length > 2 && (
                      <div className="px-1 text-left text-[9.5px] text-[#71717A]">
                        +{items.length - 2} more
                      </div>
                    )}
                  </div>

                  <div className="mt-1 flex items-center gap-1 sm:hidden">
                    {hasWork && (
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: workAccent }} />
                    )}
                    {hasPersonal && (
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: personalAccent }}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK VIEW */}
      {mode === 'week' && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
          {weekDates.map((dKey) => {
            const items = getAgendaForDate(dKey, false);
            const isToday = dKey === todayKey;
            const isSelected = dKey === selectedDate;
            return (
              <button
                key={dKey}
                type="button"
                onClick={() => setSelectedDate(dKey)}
                className={`flex min-h-[88px] flex-col rounded-2xl border p-3 text-left transition sm:min-h-[180px] ${
                  isSelected
                    ? 'border-white/25 bg-[#15151A]'
                    : 'border-white/[0.07] bg-[#111114] hover:border-white/14'
                }`}
              >
                <div className="flex w-full items-center justify-between sm:flex-col sm:items-start">
                  <span className="text-[11px] font-medium tracking-[0.04em] text-[#71717A] uppercase">
                    {formatReadableDate(dKey, { weekday: 'short' })}
                  </span>
                  <span
                    className={`tabular mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-[14px] font-semibold ${
                      isToday ? 'bg-[#F4F4F5] text-[#09090B]' : 'text-[#F4F4F5]'
                    }`}
                  >
                    {Number(dKey.slice(8, 10))}
                  </span>
                </div>
                <div className="mt-2.5 w-full space-y-1.5">
                  {items.slice(0, 5).map((item) => (
                    <div
                      key={`${item.kind}-${item.id}`}
                      className="flex flex-col text-[11px]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: item.space === 'work' ? workAccent : personalAccent,
                          }}
                        />
                        <span
                          className={`truncate font-medium ${
                            item.kind === 'task' && item.completed
                              ? 'text-[#52525B] line-through'
                              : 'text-[#E4E4E7]'
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                      {item.time && (
                        <span className="tabular pl-3 text-[10px] text-[#71717A]">
                          {item.time}
                          {item.endTime ? `–${item.endTime}` : ''}
                        </span>
                      )}
                    </div>
                  ))}
                  {items.length > 5 && (
                    <div className="text-[10.5px] text-[#71717A]">+{items.length - 5} more</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Day Agenda */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-medium tracking-[0.04em] text-[#A1A1AA] uppercase">
              {selectedDate === tomorrowKey
                ? `Tomorrow · ${formatReadableDate(selectedDate, { month: 'short', day: 'numeric' })}`
                : formatReadableDate(selectedDate, { weekday: 'short', month: 'short', day: 'numeric' })}
            </h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onQuickAddForDate(selectedDate, 'event')}
              className="btn-ghost px-3 py-1.5 text-[12px]"
            >
              <Plus className="h-3.5 w-3.5" />
              Slot / Event
            </button>
            <button
              type="button"
              onClick={() => onQuickAddForDate(selectedDate, 'task')}
              className="btn-ghost px-3 py-1.5 text-[12px]"
            >
              <Plus className="h-3.5 w-3.5" />
              Task
            </button>
          </div>
        </div>

        {selectedItems.length === 0 ? (
          <div className="hairline-t hairline-b py-8 text-center text-[13px] text-[#71717A]">
            Nothing scheduled on this day yet. Add a fixed weekly slot or plan a one-off event above.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
            {selectedItems.map((item) => {
              const dot = item.space === 'work' ? workAccent : personalAccent;

              if (item.kind === 'slot') {
                const s = item.slot;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 py-3.5 ${s.isSkipped ? 'opacity-45' : ''}`}
                  >
                    <div
                      className="h-8 w-[3px] shrink-0 rounded-full"
                      style={{ backgroundColor: dot }}
                    />
                    <button
                      type="button"
                      onClick={() => setAdjustingSlot(s)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`truncate text-[14.5px] font-medium ${
                            s.isSkipped ? 'text-[#71717A] line-through' : 'text-[#F4F4F5]'
                          }`}
                        >
                          {s.title}
                        </span>
                        {s.isOverridden && (
                          <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-[#D4D4D8]">
                            Adjusted
                          </span>
                        )}
                        {s.isSkipped && (
                          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-[#71717A]">
                            Skipped
                          </span>
                        )}
                        {s.hasConflict && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#D4A76A]/15 px-2 py-0.5 text-[10px] text-[#E3C08C]">
                            <AlertCircle className="h-2.5 w-2.5" />
                            Overlap
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#71717A]">
                        <span className="tabular font-medium text-[#A1A1AA]">
                          {formatTimeRange(s.startTime, s.endTime)}
                        </span>
                        <span>·</span>
                        <span className="capitalize">{item.space} slot</span>
                      </div>
                    </button>

                    {s.isSkipped ? (
                      <button
                        type="button"
                        onClick={() => clearSlotOverride(s.space, s.slotId, s.date)}
                        className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-[#D4D4D8] hover:border-white/20"
                      >
                        Restore
                      </button>
                    ) : (
                      <a
                        href={buildGoogleCalendarEventUrl({
                          title: s.title,
                          date: s.date,
                          startTime: s.startTime,
                          endTime: s.endTime,
                          notes: s.notes,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open in Google Calendar"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition hover:bg-white/6 hover:text-[#F4F4F5]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                );
              }

              return (
                <div key={`${item.kind}-${item.id}`} className="flex items-center gap-3 py-3.5">
                  {item.kind === 'task' ? (
                    <button
                      type="button"
                      onClick={() => toggleTask(item.space, item.id)}
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition"
                      style={{
                        borderColor: item.completed ? dot : 'rgba(255,255,255,0.22)',
                        backgroundColor: item.completed ? dot : 'transparent',
                      }}
                    >
                      {item.completed && <Check className="h-3 w-3 stroke-[2.8] text-[#09090B]" />}
                    </button>
                  ) : (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: dot }} />
                  )}

                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate text-[14.5px] ${
                        item.kind === 'task' && item.completed
                          ? 'text-[#52525B] line-through'
                          : 'text-[#F4F4F5]'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#71717A]">
                      <span className="capitalize">{item.space}</span>
                      <span>·</span>
                      <span className="capitalize">
                        {item.kind === 'event' && item.source === 'gcal' ? 'Google Calendar' : item.kind}
                      </span>
                      {item.time && (
                        <>
                          <span>·</span>
                          <span className="tabular inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {item.time}
                            {item.endTime ? ` – ${item.endTime}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {item.kind === 'event' && item.source !== 'gcal' && (
                    <a
                      href={buildGoogleCalendarEventUrl({
                        title: item.title,
                        date: selectedDate,
                        startTime: item.time,
                        endTime: item.endTime,
                        notes: item.notes,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open in Google Calendar"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#52525B] transition hover:bg-white/6 hover:text-[#F4F4F5]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}

                  {item.kind !== 'deadline' && (
                    <button
                      type="button"
                      aria-label="Delete"
                      onClick={() =>
                        item.kind === 'task'
                          ? deleteTask(item.space, item.id)
                          : deleteEvent(item.space, item.id)
                      }
                      className="p-1.5 text-[#52525B] transition hover:text-[#E49595]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modals */}
      <WeeklySlotsSheet
        open={slotsOpen}
        onClose={() => setSlotsOpen(false)}
        defaultSpace={space === 'personal' ? 'personal' : 'work'}
      />
      <DaySlotOverrideSheet
        slot={adjustingSlot}
        onClose={() => setAdjustingSlot(null)}
        onOpenTemplateEditor={() => setSlotsOpen(true)}
      />
      <GoogleCalendarSheet open={gcalOpen} onClose={() => setGcalOpen(false)} />
    </div>
  );
};
