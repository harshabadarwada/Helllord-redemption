import React, { useMemo, useState } from 'react';
import { AlertCircle, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { DomainSpace, WeeklySlot } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import {
  DAY_LABELS_TINY,
  findWeeklySlotConflicts,
  formatDaysSummary,
  formatDurationCompact,
  formatTimeRange,
  getOrderedDayIndexes,
} from '../../utils/slots';
import { buildGoogleCalendarSlotUrl } from '../../utils/gcal';
import { Sheet } from '../ui/Sheet';
import { Segmented } from '../ui/Segmented';

interface WeeklySlotsSheetProps {
  open: boolean;
  onClose: () => void;
  defaultSpace: DomainSpace;
}

export const WeeklySlotsSheet: React.FC<WeeklySlotsSheetProps> = ({
  open,
  onClose,
  defaultSpace,
}) => {
  const {
    state,
    getAccentColor,
    addWeeklySlot,
    updateWeeklySlot,
    deleteWeeklySlot,
    notify,
  } = useAppStore();

  const [space, setSpace] = useState<DomainSpace>(defaultSpace);
  const [editing, setEditing] = useState<WeeklySlot | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [categoryId, setCategoryId] = useState('');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setSpace(defaultSpace);
    setShowForm(false);
    setEditing(null);
  }, [open, defaultSpace]);

  const categories = state.settings.categories[space];
  const slots = useMemo(
    () =>
      (space === 'work' ? state.work.weeklySlots : state.personal.weeklySlots)
        .slice()
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [space, state.work.weeklySlots, state.personal.weeklySlots]
  );

  const orderedDays = getOrderedDayIndexes(state.settings.weekStartsOn);
  const accent = getAccentColor(space);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setDays([1, 2, 3, 4, 5]);
    setStartTime('09:00');
    setEndTime('10:00');
    setCategoryId(categories[0]?.id || '');
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (slot: WeeklySlot) => {
    setEditing(slot);
    setTitle(slot.title);
    setDays([...slot.daysOfWeek]);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setCategoryId(slot.categoryId);
    setNotes(slot.notes || '');
    setShowForm(true);
  };

  const toggleDay = (d: number) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const conflicts = useMemo(
    () =>
      showForm
        ? findWeeklySlotConflicts({ daysOfWeek: days, startTime, endTime }, slots, editing?.id)
        : [],
    [showForm, days, startTime, endTime, slots, editing]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || days.length === 0 || endTime <= startTime) return;
    if (editing) {
      updateWeeklySlot(space, editing.id, {
        title: title.trim(),
        daysOfWeek: [...days].sort((a, b) => a - b),
        startTime,
        endTime,
        categoryId: categoryId || categories[0]?.id || '',
        notes: notes.trim() || undefined,
      });
      notify('Weekly slot updated');
    } else {
      addWeeklySlot(space, {
        title: title.trim(),
        daysOfWeek: [...days].sort((a, b) => a - b),
        startTime,
        endTime,
        categoryId: categoryId || categories[0]?.id || '',
        notes: notes.trim() || undefined,
        enabled: true,
      });
      notify('Fixed slot added to weekly schedule');
    }
    setShowForm(false);
    setEditing(null);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Weekly Fixed Slots"
      subtitle="Build your ideal recurring week. Adjust any single day anytime."
      maxWidthClass="md:max-w-[540px]"
    >
      <div className="space-y-5">
        <Segmented
          options={[
            { value: 'work', label: 'Work', dotColor: getAccentColor('work') },
            { value: 'personal', label: 'Personal', dotColor: getAccentColor('personal') },
          ]}
          value={space}
          onChange={(v) => {
            setSpace(v as DomainSpace);
            setShowForm(false);
          }}
          size="sm"
          fullWidth
        />

        {showForm ? (
          <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#141418] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-[#F4F4F5]">
                {editing ? 'Edit Fixed Slot' : 'New Fixed Slot'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-[12px] text-[#71717A] hover:text-[#F4F4F5]"
              >
                Cancel
              </button>
            </div>

            <div>
              <label className="field-label">Slot title</label>
              <input
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={space === 'work' ? 'e.g. Deep Work Block' : 'e.g. Gym / Guitar Practice'}
                className="field"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="field-label mb-0">Days</label>
                <div className="flex gap-2 text-[11px] text-[#71717A]">
                  <button type="button" onClick={() => setDays([1, 2, 3, 4, 5])} className="hover:text-[#F4F4F5]">
                    Weekdays
                  </button>
                  <button type="button" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])} className="hover:text-[#F4F4F5]">
                    All
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {orderedDays.map((dow) => {
                  const active = days.includes(dow);
                  return (
                    <button
                      key={dow}
                      type="button"
                      onClick={() => toggleDay(dow)}
                      className={`h-9 rounded-xl border text-[12.5px] font-semibold transition ${
                        active
                          ? 'border-transparent text-[#09090B]'
                          : 'border-white/[0.08] bg-[#111114] text-[#71717A] hover:text-[#E4E4E7]'
                      }`}
                      style={active ? { backgroundColor: accent } : undefined}
                    >
                      {DAY_LABELS_TINY[dow]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Start time</label>
                <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="field tabular" />
              </div>
              <div>
                <label className="field-label">End time</label>
                <input type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="field tabular" />
              </div>
            </div>

            {endTime <= startTime && (
              <p className="text-[12px] text-[#E49595]">End time must be after start time.</p>
            )}

            {conflicts.length > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-[#D4A76A]/25 bg-[#D4A76A]/10 px-3 py-2 text-[12px] text-[#E3C08C]">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Overlaps with{' '}
                  {conflicts.map((c) => `${c.slot.title} (${formatTimeRange(c.slot.startTime, c.slot.endTime)})`).join(', ')}.
                </span>
              </div>
            )}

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

            <div>
              <label className="field-label">Notes (optional)</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cue or focus..." className="field" />
            </div>

            <div className="flex items-center justify-between pt-1">
              {editing ? (
                <button
                  type="button"
                  onClick={() => {
                    deleteWeeklySlot(space, editing.id);
                    setShowForm(false);
                    setEditing(null);
                  }}
                  className="btn-danger px-3 py-2 text-[12.5px]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={!title.trim() || days.length === 0 || endTime <= startTime}
                className="btn-primary"
              >
                {editing ? 'Update Slot' : 'Save Slot'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <button type="button" onClick={openNew} className="btn-primary w-full">
              <Plus className="h-4 w-4" />
              Add Fixed {space === 'work' ? 'Work' : 'Personal'} Slot
            </button>

            {slots.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.08] px-5 py-8 text-center text-[13px] text-[#71717A]">
                No fixed slots in {space} yet. Create your recurring time blocks (deep work, workouts, guitar, cybersecurity, etc.) and they&apos;ll auto-appear across every day and sync to Google Calendar.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className={`flex items-start justify-between gap-3 py-3.5 ${
                      slot.enabled ? '' : 'opacity-45'
                    }`}
                  >
                    <button type="button" onClick={() => openEdit(slot)} className="min-w-0 flex-1 text-left">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[14.5px] font-medium text-[#F4F4F5]">
                          {slot.title}
                        </span>
                        <span className="tabular text-[11px] text-[#71717A]">
                          {formatDurationCompact(slot.startTime, slot.endTime)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-[#A1A1AA]">
                        <span className="tabular">{formatTimeRange(slot.startTime, slot.endTime)}</span>
                        <span>·</span>
                        <span className="text-[#71717A]">{formatDaysSummary(slot.daysOfWeek)}</span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <a
                        href={buildGoogleCalendarSlotUrl(slot)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Add recurring slot to Google Calendar"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.07] text-[#71717A] transition hover:border-white/16 hover:text-[#F4F4F5]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => updateWeeklySlot(space, slot.id, { enabled: !slot.enabled })}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                          slot.enabled
                            ? 'border-white/14 bg-white/[0.06] text-[#E4E4E7]'
                            : 'border-white/[0.06] text-[#71717A]'
                        }`}
                      >
                        {slot.enabled ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
};
