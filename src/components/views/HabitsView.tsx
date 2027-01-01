import React, { useMemo, useState } from 'react';
import { Check, Flame, Plus, Repeat, Trash2 } from 'lucide-react';
import type { DomainSpace, Habit } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { addDays, formatShortWeekday, toDateKey } from '../../utils/dates';
import { computeHabitStreaks } from '../../utils/metrics';
import { EmptyState } from '../ui/EmptyState';
import { CompletionGraph } from '../ui/CompletionGraph';
import { StreakBoostStrip } from '../ui/StreakBoostStrip';
import { ActivityCheckInModal } from '../coach/ActivityCheckInModal';
import { getLastHabitLog, inferHabitMetric, roundClean } from '../../utils/coach';
import { Sheet } from '../ui/Sheet';

export const HabitsView: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const { state, getSpaceData, getAccentColor, addHabit, updateHabit, deleteHabit, notify } =
    useAppStore();
  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const categories = state.settings.categories[space];
  const todayKey = toDateKey();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [checkInTarget, setCheckInTarget] = useState<{ habit: Habit; dateKey: string } | null>(null);

  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(todayKey, i - 6)), [todayKey]);
  const last28 = useMemo(() => Array.from({ length: 28 }, (_, i) => addDays(todayKey, i - 27)), [todayKey]);

  const activeHabits = data.habits.filter((h) => !h.archived);
  const doneToday = activeHabits.filter((h) => h.completedDates.includes(todayKey)).length;
  const avgRate =
    activeHabits.length > 0
      ? Math.round(activeHabits.reduce((sum, h) => sum + computeHabitStreaks(h, todayKey).rate30, 0) / activeHabits.length)
      : 0;

  const quickTemplates =
    space === 'personal'
      ? [
          { name: 'Gym', cat: 'p-fitness' },
          { name: 'Running', cat: 'p-fitness' },
          { name: 'Editing', cat: 'p-creative' },
          { name: 'Cinematography', cat: 'p-creative' },
          { name: 'Guitar', cat: 'p-learning' },
          { name: 'Cybersecurity', cat: 'p-learning' },
          { name: 'Sleep on time', cat: 'p-health' },
          { name: 'Reading', cat: 'p-learning' },
        ]
      : [
          { name: 'Deep work block', cat: 'w-daily' },
          { name: 'Skill learning', cat: 'w-skills' },
          { name: 'Plan tomorrow', cat: 'w-daily' },
          { name: 'Progress log', cat: 'w-projects' },
        ];

  const remainingTemplates = quickTemplates.filter(
    (t) => !activeHabits.some((h) => h.name.toLowerCase() === t.name.toLowerCase())
  );

  const quickAddHabit = (name: string, preferredCatId: string) => {
    const catId = categories.some((c) => c.id === preferredCatId)
      ? preferredCatId
      : categories[0]?.id || '';
    addHabit(space, {
      name,
      categoryId: catId,
      frequency: 'daily',
      targetDaysPerWeek: 7,
    });
    notify(`Added "${name}" habit`);
  };

  return (
    <div className="animate-view space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">Habits</h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            Quiet consistency tracking with real streaks computed from your check-ins.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Habit
        </button>
      </header>

      {activeHabits.length > 0 && (
        <div className="grid grid-cols-3 gap-4 border-b border-white/[0.06] pb-5">
          <div>
            <div className="text-[11px] text-[#71717A]">Today</div>
            <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
              {doneToday}/{activeHabits.length}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#71717A]">30-day rate</div>
            <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">{avgRate}%</div>
          </div>
          <div>
            <div className="text-[11px] text-[#71717A]">Active habits</div>
            <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">{activeHabits.length}</div>
          </div>
        </div>
      )}

      {/* Animated Streak Momentum & Milestone Boost */}
      <StreakBoostStrip
        habits={data.habits}
        accent={accent}
        spaceLabel={space === 'work' ? 'Work' : 'Personal'}
      />

      {/* Habit Completion Graph + 12-week Heatmap */}
      <CompletionGraph
        mode="single"
        title="Habit Completion Rate"
        spaceData={data}
        accent={accent}
        defaultRange="30d"
        defaultMetric="habits"
        showHeatmap
      />

      {/* Optional 1-tap starter habit chips (nothing pre-added without your tap) */}
      {remainingTemplates.length > 0 && (
        <section className="space-y-2">
          <div className="text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Quick-add {space === 'personal' ? 'personal' : 'work'} habits
          </div>
          <div className="flex flex-wrap gap-1.5">
            {remainingTemplates.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                onClick={() => quickAddHabit(tpl.name, tpl.cat)}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[12px] font-medium text-[#A1A1AA] transition hover:border-white/20 hover:text-[#F4F4F5]"
              >
                <Plus className="h-3 w-3" />
                {tpl.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {activeHabits.length === 0 ? (
        <EmptyState
          icon={<Repeat className="h-7 w-7" />}
          title={`No ${space} habits yet`}
          description="Keep it focused—start with 2 or 3 non-negotiable daily habits."
          actionLabel="+ Create Habit"
          onAction={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
        />
      ) : (
        <div className="space-y-3">
          {activeHabits.map((habit) => {
            const stats = computeHabitStreaks(habit, todayKey);
            const isExpanded = expandedId === habit.id;
            const dateSet = new Set(habit.completedDates);

            return (
              <article
                key={habit.id}
                className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : habit.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-[15.5px] font-semibold text-[#F4F4F5]">
                        {habit.name}
                      </h3>
                      {stats.currentStreak > 0 && (
                        <span className="tabular inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-[#D4D4D8]">
                          <Flame className="h-3 w-3" style={{ color: accent }} />
                          {stats.currentStreak}d
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#71717A]">
                      <span>
                        {habit.frequency === 'daily'
                          ? 'Daily'
                          : habit.frequency === 'weekdays'
                          ? 'Weekdays'
                          : `${habit.targetDaysPerWeek}× / week`}
                      </span>
                      <span>·</span>
                      <span className="tabular">Best {stats.bestStreak}d</span>
                      <span>·</span>
                      <span className="tabular">{stats.rate30}% (30d)</span>
                      {(() => {
                        const lastLog = getLastHabitLog(habit);
                        const spec = inferHabitMetric(habit);
                        if (!lastLog) return null;
                        return (
                          <>
                            <span>·</span>
                            <span className="tabular" style={{ color: accent }}>
                              Last {lastLog.log.value} {lastLog.log.unit} → Next{' '}
                              {roundClean(lastLog.log.value + spec.improvementStep)} {spec.unit}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditing(habit);
                      setSheetOpen(true);
                    }}
                    className="shrink-0 rounded-lg border border-white/[0.07] px-2.5 py-1 text-[11.5px] text-[#71717A] transition hover:border-white/16 hover:text-[#F4F4F5]"
                  >
                    Edit
                  </button>
                </div>

                {/* 7-day tap strip */}
                <div className="mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
                  {last7.map((dKey) => {
                    const done = dateSet.has(dKey);
                    const isToday = dKey === todayKey;
                    return (
                      <button
                        key={dKey}
                        type="button"
                        onClick={() => setCheckInTarget({ habit, dateKey: dKey })}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 transition active:scale-95 ${
                          done
                            ? 'border-transparent text-[#09090B]'
                            : isToday
                            ? 'border-white/22 bg-white/[0.04] text-[#F4F4F5]'
                            : 'border-white/[0.06] bg-transparent text-[#71717A] hover:border-white/14'
                        }`}
                        style={done ? { backgroundColor: accent } : undefined}
                      >
                        <span className="text-[10px] font-medium opacity-75">
                          {formatShortWeekday(dKey)}
                        </span>
                        <span className="tabular flex h-5 w-5 items-center justify-center text-[11px] font-semibold">
                          {habit.logsByDate?.[dKey]
                            ? `${habit.logsByDate[dKey].value}`
                            : done
                            ? <Check className="animate-check h-3.5 w-3.5 stroke-[2.8]" />
                            : Number(dKey.slice(8, 10))}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Expandable 28-day matrix */}
                {isExpanded && (
                  <div className="hairline-t mt-4 pt-4">
                    <div className="mb-2 flex items-center justify-between text-[11px] text-[#71717A]">
                      <span>Last 28 days</span>
                      <span className="tabular">{stats.totalCompletions} total check-ins</span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-14">
                      {last28.map((dKey) => {
                        const done = dateSet.has(dKey);
                        return (
                          <button
                            key={dKey}
                            type="button"
                            title={dKey}
                            onClick={() => setCheckInTarget({ habit, dateKey: dKey })}
                            className="h-5 rounded-[5px] border transition"
                            style={{
                              borderColor: done ? 'transparent' : 'rgba(255,255,255,0.07)',
                              backgroundColor: done ? accent : 'rgba(255,255,255,0.02)',
                            }}
                          />
                        );
                      })}
                    </div>
                    {habit.cue && (
                      <p className="mt-3 text-[12px] text-[#71717A]">Cue: {habit.cue}</p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <HabitEditorSheet
        open={sheetOpen}
        habit={editing}
        categories={categories}
        onClose={() => setSheetOpen(false)}
        onSave={(payload) => {
          if (editing) {
            updateHabit(space, editing.id, payload);
            notify('Habit updated');
          } else {
            addHabit(space, payload);
            notify('Habit created');
          }
          setSheetOpen(false);
        }}
        onDelete={
          editing
            ? () => {
                deleteHabit(space, editing.id);
                setSheetOpen(false);
              }
            : undefined
        }
      />

      <ActivityCheckInModal
        habit={checkInTarget?.habit ?? null}
        space={space}
        dateKey={checkInTarget?.dateKey ?? todayKey}
        onClose={() => setCheckInTarget(null)}
      />
    </div>
  );
};

const HabitEditorSheet: React.FC<{
  open: boolean;
  habit: Habit | null;
  categories: Array<{ id: string; label: string }>;
  onClose: () => void;
  onSave: (payload: Omit<Habit, 'id' | 'space' | 'createdAt' | 'completedDates'>) => void;
  onDelete?: () => void;
}> = ({ open, habit, categories, onClose, onSave, onDelete }) => {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] = useState<Habit['frequency']>('daily');
  const [targetDaysPerWeek, setTargetDaysPerWeek] = useState(7);
  const [cue, setCue] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setName(habit?.name ?? '');
    setCategoryId(habit?.categoryId ?? categories[0]?.id ?? '');
    setFrequency(habit?.frequency ?? 'daily');
    setTargetDaysPerWeek(habit?.targetDaysPerWeek ?? 7);
    setCue(habit?.cue ?? '');
  }, [open, habit, categories]);

  return (
    <Sheet open={open} onClose={onClose} title={habit ? 'Edit Habit' : 'New Habit'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave({
            name: name.trim(),
            categoryId,
            frequency,
            targetDaysPerWeek:
              frequency === 'daily' ? 7 : frequency === 'weekdays' ? 5 : Math.min(7, Math.max(1, targetDaysPerWeek)),
            cue: cue.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Habit name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="field" placeholder="e.g. Sleep before 11:30 PM" />
        </div>
        <div className="grid grid-cols-2 gap-3">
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
            <label className="field-label">Frequency</label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as Habit['frequency'])}
              className="field"
            >
              <option value="daily" className="bg-[#111114]">Daily</option>
              <option value="weekdays" className="bg-[#111114]">Weekdays</option>
              <option value="custom" className="bg-[#111114]">Custom days/week</option>
            </select>
          </div>
        </div>
        {frequency === 'custom' && (
          <div>
            <label className="field-label">Target days per week ({targetDaysPerWeek})</label>
            <input
              type="range"
              min={1}
              max={6}
              value={targetDaysPerWeek}
              onChange={(e) => setTargetDaysPerWeek(Number(e.target.value))}
              className="w-full accent-white"
            />
          </div>
        )}
        <div>
          <label className="field-label">Cue / reminder note (optional)</label>
          <input value={cue} onChange={(e) => setCue(e.target.value)} className="field" placeholder="After morning coffee..." />
        </div>
        <div className="flex items-center justify-between pt-2">
          {onDelete ? (
            <button type="button" onClick={onDelete} className="btn-danger">
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" className="btn-primary">Save</button>
          </div>
        </div>
      </form>
    </Sheet>
  );
};
