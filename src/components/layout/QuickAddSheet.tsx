import React, { useEffect, useState } from 'react';
import type { DomainSpace, PriorityLevel, TransactionType, ViewSpace } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { toDateKey } from '../../utils/dates';
import { Sheet } from '../ui/Sheet';
import { Segmented } from '../ui/Segmented';

type CaptureKind = 'task' | 'event' | 'money' | 'lent' | 'habit' | 'goal' | 'project' | 'log';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  activeSpace: ViewSpace;
  defaultDate?: string;
  defaultKind?: CaptureKind;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  onClose,
  activeSpace,
  defaultDate,
  defaultKind = 'task',
}) => {
  const {
    state,
    addTask,
    addEvent,
    addTransaction,
    addLentEntry,
    addHabit,
    addGoal,
    addProject,
    addGrowthLog,
    addWorkout,
    notify,
    getAccentColor,
  } = useAppStore();

  const [space, setSpace] = useState<DomainSpace>(activeSpace === 'personal' ? 'personal' : 'work');
  const [kind, setKind] = useState<CaptureKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate || toDateKey());
  const [time, setTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [isTop, setIsTop] = useState(false);
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txCategory, setTxCategory] = useState('');
  const [person, setPerson] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [duration, setDuration] = useState('');
  const [tag, setTag] = useState('');
  const [logMode, setLogMode] = useState<'skill' | 'workout'>('skill');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    const nextSpace: DomainSpace = activeSpace === 'life' ? 'work' : activeSpace;
    setSpace(nextSpace);
    setKind(defaultKind);
    setDate(defaultDate || toDateKey());
    setTitle('');
    setTime('');
    setEndTime('');
    setAmount('');
    setPerson('');
    setDueDate('');
    setDuration('');
    setNotes('');
    setIsTop(false);
    setPriority('medium');
    setLogMode('skill');
  }, [open, activeSpace, defaultDate, defaultKind]);

  useEffect(() => {
    const cats = state.settings.categories[space];
    setCategoryId(cats[0]?.id || '');
    const finCats =
      space === 'work'
        ? txType === 'income'
          ? state.settings.financeCategories.work.income
          : state.settings.financeCategories.work.expense
        : state.settings.financeCategories.personal[txType];
    setTxCategory(finCats[0] || 'Other');
    if (space === 'work' && txType === 'savings') setTxType('expense');
    setTag(state.settings.skillTags[space][0] || 'General');
  }, [space, txType, state.settings]);

  const categories = state.settings.categories[space];
  const financeCats =
    space === 'work'
      ? txType === 'income'
        ? state.settings.financeCategories.work.income
        : state.settings.financeCategories.work.expense
      : state.settings.financeCategories.personal[txType];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (kind === 'money') {
      const parsed = Number(amount);
      if (!parsed || parsed <= 0) return;
      addTransaction(space, {
        type: txType,
        amount: parsed,
        category: txCategory || 'Other',
        date,
        note: title.trim() || undefined,
      });
      notify(`Logged ${txType === 'income' ? 'received' : txType === 'expense' ? 'spent' : 'saved'} in ${space === 'work' ? 'Work' : 'Personal'}`);
      onClose();
      return;
    }

    if (kind === 'lent') {
      const parsed = Number(amount);
      if (!person.trim() || !parsed || parsed <= 0) return;
      addLentEntry(space, {
        direction: 'lent',
        person: person.trim(),
        amount: parsed,
        lentDate: date,
        dueDate: dueDate || undefined,
        note: title.trim() || undefined,
      });
      notify(`Tracked money lent to ${person.trim()}`);
      onClose();
      return;
    }

    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    if (kind === 'task') {
      addTask(space, {
        title: cleanTitle,
        date,
        dueTime: time || undefined,
        priority,
        categoryId,
        isTopPriority: isTop,
        notes: notes.trim() || undefined,
      });
      notify(`Added task to ${space === 'work' ? 'Work' : 'Personal'}`);
    } else if (kind === 'event') {
      addEvent(space, {
        title: cleanTitle,
        date,
        startTime: time || undefined,
        endTime: endTime || undefined,
        categoryId,
        notes: notes.trim() || undefined,
      });
      notify('Event added');
    } else if (kind === 'habit') {
      addHabit(space, {
        name: cleanTitle,
        categoryId,
        frequency: 'daily',
        targetDaysPerWeek: 7,
        cue: notes.trim() || undefined,
      });
      notify('Habit created');
    } else if (kind === 'goal') {
      addGoal(space, {
        title: cleanTitle,
        categoryId,
        year: Number(date.slice(0, 4)) || state.settings.activeYear,
        targetDate: date || undefined,
        status: 'active',
        milestones: [],
        description: notes.trim() || undefined,
      });
      notify('Goal created');
    } else if (kind === 'project') {
      addProject(space, {
        title: cleanTitle,
        categoryId,
        status: 'active',
        deadline: date || undefined,
        subtasks: [],
        description: notes.trim() || undefined,
      });
      notify('Project created');
    } else if (kind === 'log') {
      if (space === 'personal' && logMode === 'workout') {
        addWorkout({
          date,
          title: cleanTitle,
          type: tag || state.settings.workoutTypes[0] || 'Strength',
          durationMinutes: duration ? Number(duration) : undefined,
          intensity: 'moderate',
          notes: notes.trim() || undefined,
        });
        notify('Workout logged');
      } else {
        addGrowthLog(space, {
          kind: space === 'work' ? 'achievement' : 'skill',
          tag: tag || 'General',
          title: cleanTitle,
          date,
          durationMinutes: duration ? Number(duration) : undefined,
          notes: notes.trim() || undefined,
        });
        notify(space === 'work' ? 'Achievement / skill logged' : 'Learning session logged');
      }
    }

    onClose();
  };

  const kindOptions: Array<{ id: CaptureKind; label: string }> = [
    { id: 'task', label: 'Task' },
    { id: 'event', label: 'Event' },
    { id: 'money', label: 'Money' },
    { id: 'lent', label: 'Lent' },
    { id: 'habit', label: 'Habit' },
    { id: 'goal', label: 'Goal' },
    { id: 'project', label: 'Project' },
    { id: 'log', label: space === 'personal' ? 'Log' : 'Win' },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="Quick Add" subtitle="Fast capture into your chosen space">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Space selector */}
        <Segmented
          options={[
            { value: 'work', label: 'Work', dotColor: getAccentColor('work') },
            { value: 'personal', label: 'Personal', dotColor: getAccentColor('personal') },
          ]}
          value={space}
          onChange={setSpace}
          size="sm"
          fullWidth
        />

        {/* Entry type strip */}
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          {kindOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setKind(opt.id)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                kind === opt.id
                  ? 'border-white/25 bg-[#F4F4F5] text-[#09090B]'
                  : 'border-white/8 bg-[#141418] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Dynamic Fields */}
        {kind === 'lent' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Who owes you</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Name / client"
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="field-label">Amount ({state.settings.currency})</label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  required
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="field tabular"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Date lent</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
              </div>
              <div>
                <label className="field-label">Payback date</label>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="field tabular" />
              </div>
            </div>
            <div>
              <label className="field-label">Note (optional)</label>
              <input
                type="text"
                placeholder="Reason or reminder..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="field"
              />
            </div>
          </>
        ) : kind === 'money' ? (
          <>
            <Segmented
              options={
                space === 'personal'
                  ? [
                      { value: 'expense', label: 'Spent' },
                      { value: 'income', label: 'Received' },
                      { value: 'savings', label: 'Saved' },
                    ]
                  : [
                      { value: 'expense', label: 'Spent' },
                      { value: 'income', label: 'Received' },
                    ]
              }
              value={txType}
              onChange={(v) => setTxType(v as TransactionType)}
              size="sm"
              fullWidth
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">Amount ({state.settings.currency})</label>
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  required
                  autoFocus
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="field tabular"
                />
              </div>
              <div>
                <label className="field-label">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="field tabular"
                />
              </div>
            </div>
            <div>
              <label className="field-label">Category</label>
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                className="field"
              >
                {financeCats.map((c) => (
                  <option key={c} value={c} className="bg-[#111114]">
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Note (optional)</label>
              <input
                type="text"
                placeholder="What was this for?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="field"
              />
            </div>
          </>
        ) : (
          <>
            {kind === 'log' && space === 'personal' && (
              <Segmented
                options={[
                  { value: 'skill', label: 'Skill / Learning' },
                  { value: 'workout', label: 'Workout' },
                ]}
                value={logMode}
                onChange={(v) => {
                  setLogMode(v as 'skill' | 'workout');
                  setTag(
                    v === 'workout'
                      ? state.settings.workoutTypes[0] || 'Strength'
                      : state.settings.skillTags.personal[0] || 'Guitar'
                  );
                }}
                size="sm"
                fullWidth
              />
            )}

            <div>
              <label className="field-label">
                {kind === 'task'
                  ? 'Task'
                  : kind === 'event'
                  ? 'Event title'
                  : kind === 'habit'
                  ? 'Habit name'
                  : kind === 'goal'
                  ? 'Goal'
                  : kind === 'project'
                  ? 'Project name'
                  : space === 'personal' && logMode === 'workout'
                  ? 'Workout title'
                  : space === 'work'
                  ? 'Skill or achievement'
                  : 'Session / note title'}
              </label>
              <input
                type="text"
                required
                autoFocus
                placeholder={
                  kind === 'task'
                    ? 'e.g. Ship v1 architecture'
                    : kind === 'habit'
                    ? 'e.g. 30m deep work'
                    : kind === 'log' && space === 'personal' && logMode === 'skill'
                    ? 'e.g. Practiced barre chords'
                    : 'Type a concise title...'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="field"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {kind !== 'habit' && (
                <div>
                  <label className="field-label">
                    {kind === 'goal' || kind === 'project' ? 'Target date' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="field tabular"
                  />
                </div>
              )}

              {kind === 'log' ? (
                <div>
                  <label className="field-label">
                    {space === 'personal' && logMode === 'workout' ? 'Workout type' : 'Skill tag'}
                  </label>
                  <select value={tag} onChange={(e) => setTag(e.target.value)} className="field">
                    {(space === 'personal' && logMode === 'workout'
                      ? state.settings.workoutTypes
                      : state.settings.skillTags[space]
                    ).map((t) => (
                      <option key={t} value={t} className="bg-[#111114]">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className={kind === 'habit' ? 'col-span-2' : ''}>
                  <label className="field-label">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="field"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#111114]">
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {(kind === 'task' || kind === 'event') && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="field-label">{kind === 'event' ? 'Start time' : 'Time (optional)'}</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="field tabular"
                  />
                </div>
                {kind === 'event' ? (
                  <div>
                    <label className="field-label">End time</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="field tabular"
                    />
                  </div>
                ) : (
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
                )}
              </div>
            )}

            {kind === 'task' && (
              <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#A1A1AA]">
                <input
                  type="checkbox"
                  checked={isTop}
                  onChange={(e) => setIsTop(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#17171B] accent-white"
                />
                Pin as today&apos;s top priority
              </label>
            )}

            {kind === 'log' && (
              <div>
                <label className="field-label">Duration (minutes, optional)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="e.g. 45"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="field tabular"
                />
              </div>
            )}

            <div>
              <label className="field-label">Notes (optional)</label>
              <textarea
                rows={2}
                placeholder="Context or cue..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="field resize-none"
              />
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">
            Cancel
          </button>
          <button type="submit" className="btn-primary">
            Save
          </button>
        </div>
      </form>
    </Sheet>
  );
};
