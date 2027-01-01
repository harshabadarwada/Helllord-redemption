import React, { useMemo, useState } from 'react';
import { Check, Plus, Target, Trash2 } from 'lucide-react';
import type { DomainSpace, Goal, GoalStatus, Milestone } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { uid } from '../../store/defaults';
import { computeGoalProgress } from '../../utils/metrics';
import { getCountdownLabel, toDateKey } from '../../utils/dates';
import { EmptyState } from '../ui/EmptyState';
import { ProgressBar } from '../ui/ProgressBar';
import { Sheet } from '../ui/Sheet';
import { Segmented } from '../ui/Segmented';

export const GoalsView: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const { state, getSpaceData, getAccentColor, addGoal, updateGoal, deleteGoal, notify } = useAppStore();
  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const categories = state.settings.categories[space];
  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('active');
  const [yearFilter, setYearFilter] = useState<number>(state.settings.activeYear);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const availableYears = useMemo(() => {
    const years = new Set<number>([state.settings.activeYear]);
    data.goals.forEach((g) => years.add(g.year));
    return Array.from(years).sort((a, b) => b - a);
  }, [data.goals, state.settings.activeYear]);

  const filtered = useMemo(
    () =>
      data.goals.filter((g) => {
        if (g.year !== yearFilter) return false;
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        return true;
      }),
    [data.goals, yearFilter, statusFilter]
  );

  const avgProgress =
    filtered.length > 0
      ? Math.round(filtered.reduce((sum, g) => sum + computeGoalProgress(g), 0) / filtered.length)
      : 0;

  const toggleMilestone = (goal: Goal, mId: string) => {
    const next = goal.milestones.map((m) => (m.id === mId ? { ...m, completed: !m.completed } : m));
    const allDone = next.length > 0 && next.every((m) => m.completed);
    updateGoal(space, goal.id, {
      milestones: next,
      status: allDone ? 'completed' : goal.status === 'completed' ? 'active' : goal.status,
    });
  };

  const addMilestoneInline = (goal: Goal) => {
    const title = (milestoneInputs[goal.id] || '').trim();
    if (!title) return;
    const next: Milestone[] = [...goal.milestones, { id: uid('ms'), title, completed: false }];
    updateGoal(space, goal.id, { milestones: next });
    setMilestoneInputs((prev) => ({ ...prev, [goal.id]: '' }));
  };

  const removeMilestone = (goal: Goal, mId: string) => {
    updateGoal(space, goal.id, { milestones: goal.milestones.filter((m) => m.id !== mId) });
  };

  return (
    <div className="animate-view space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">Goals</h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            {space === 'work'
              ? 'Career milestones, ventures & professional targets.'
              : 'Personal growth, fitness, learning & life goals.'}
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
          New Goal
        </button>
      </header>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'active', label: 'Active' },
            { value: 'completed', label: 'Done' },
            { value: 'paused', label: 'Paused' },
            { value: 'all', label: 'All' },
          ]}
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as 'all' | GoalStatus)}
          size="sm"
        />

        <div className="flex items-center gap-3">
          {filtered.length > 0 && (
            <span className="tabular text-[12px] text-[#71717A]">{avgProgress}% avg</span>
          )}
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(Number(e.target.value))}
            aria-label="Filter year"
            className="tabular rounded-xl border border-white/[0.08] bg-[#111114] px-3 py-1.5 text-[12.5px] font-medium text-[#D4D4D8] outline-none"
          >
            {availableYears.map((y) => (
              <option key={y} value={y} className="bg-[#111114]">
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="h-7 w-7" />}
          title={`No ${statusFilter === 'all' ? '' : statusFilter + ' '}goals for ${yearFilter}`}
          description="Set clear outcomes with milestones or numeric targets. No preset goals are invented for you."
          actionLabel="+ Create Goal"
          onAction={() => {
            setEditing(null);
            setSheetOpen(true);
          }}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((goal) => {
            const progress = computeGoalProgress(goal);
            const countdown = getCountdownLabel(goal.targetDate, toDateKey());
            return (
              <article
                key={goal.id}
                className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5 transition hover:border-white/14"
              >
                <div className="flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(goal);
                      setSheetOpen(true);
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium tracking-[0.04em] text-[#71717A] uppercase">
                      <span>{catMap.get(goal.categoryId) || 'General'}</span>
                      {countdown && goal.status !== 'completed' && (
                        <>
                          <span>·</span>
                          <span className="tabular normal-case tracking-normal text-[#A1A1AA]">
                            {countdown}
                          </span>
                        </>
                      )}
                      {goal.status !== 'active' && (
                        <>
                          <span>·</span>
                          <span className="text-[#D4D4D8]">{goal.status}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                      {goal.title}
                    </h3>
                    {goal.description && (
                      <p className="mt-1 text-[13px] text-[#71717A]">{goal.description}</p>
                    )}
                  </button>
                  <div className="tabular text-right text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                    {progress}%
                  </div>
                </div>

                <ProgressBar value={progress} color={accent} height={3} className="mt-4" />

                {/* Optional numeric target quick adjustment */}
                {typeof goal.targetValue === 'number' && goal.targetValue > 0 && (
                  <div className="mt-3 flex items-center justify-between gap-3 text-[12.5px] text-[#A1A1AA]">
                    <span className="tabular">
                      {goal.currentValue ?? 0} / {goal.targetValue} {goal.unit || ''}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateGoal(space, goal.id, {
                            currentValue: Math.max(0, (goal.currentValue ?? 0) - 1),
                          })
                        }
                        className="rounded-lg border border-white/[0.08] px-2.5 py-0.5 text-[#A1A1AA] hover:text-[#F4F4F5]"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateGoal(space, goal.id, {
                            currentValue: (goal.currentValue ?? 0) + 1,
                          })
                        }
                        className="rounded-lg border border-white/[0.08] px-2.5 py-0.5 text-[#A1A1AA] hover:text-[#F4F4F5]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                {/* Milestones */}
                <div className="hairline-t mt-4 pt-3.5">
                  <div className="space-y-2">
                    {goal.milestones.map((ms) => (
                      <div key={ms.id} className="group flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => toggleMilestone(goal, ms.id)}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition"
                          style={{
                            borderColor: ms.completed ? accent : 'rgba(255,255,255,0.22)',
                            backgroundColor: ms.completed ? accent : 'transparent',
                          }}
                        >
                          {ms.completed && <Check className="h-2.5 w-2.5 stroke-[3] text-[#09090B]" />}
                        </button>
                        <span
                          className={`flex-1 text-[13px] ${
                            ms.completed ? 'text-[#52525B] line-through' : 'text-[#D4D4D8]'
                          }`}
                        >
                          {ms.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeMilestone(goal, ms.id)}
                          aria-label="Remove milestone"
                          className="text-[#3F3F46] opacity-70 transition hover:text-[#E49595]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add milestone inline */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addMilestoneInline(goal);
                    }}
                    className="mt-3 flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={milestoneInputs[goal.id] || ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [goal.id]: e.target.value }))
                      }
                      placeholder="+ Add milestone..."
                      className="w-full rounded-lg bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-[#E4E4E7] placeholder-[#52525B] outline-none focus:bg-white/[0.06]"
                    />
                    {(milestoneInputs[goal.id] || '').trim() && (
                      <button
                        type="submit"
                        className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11.5px] font-medium text-[#F4F4F5]"
                      >
                        Add
                      </button>
                    )}
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Sheet */}
      <GoalEditorSheet
        open={sheetOpen}
        goal={editing}
        defaultYear={yearFilter}
        categories={categories}
        onClose={() => setSheetOpen(false)}
        onSave={(payload) => {
          if (editing) {
            updateGoal(space, editing.id, payload);
            notify('Goal updated');
          } else {
            addGoal(space, { ...payload, milestones: [] });
            notify('Goal created');
          }
          setSheetOpen(false);
        }}
        onDelete={
          editing
            ? () => {
                deleteGoal(space, editing.id);
                setSheetOpen(false);
              }
            : undefined
        }
      />
    </div>
  );
};

const GoalEditorSheet: React.FC<{
  open: boolean;
  goal: Goal | null;
  defaultYear: number;
  categories: Array<{ id: string; label: string }>;
  onClose: () => void;
  onSave: (payload: Omit<Goal, 'id' | 'space' | 'createdAt' | 'milestones'>) => void;
  onDelete?: () => void;
}> = ({ open, goal, defaultYear, categories, onClose, onSave, onDelete }) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [year, setYear] = useState(defaultYear);
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [targetValue, setTargetValue] = useState('');
  const [currentValue, setCurrentValue] = useState('');
  const [unit, setUnit] = useState('');
  const [manualProgress, setManualProgress] = useState('0');

  React.useEffect(() => {
    if (!open) return;
    setTitle(goal?.title ?? '');
    setDescription(goal?.description ?? '');
    setCategoryId(goal?.categoryId ?? categories[0]?.id ?? '');
    setYear(goal?.year ?? defaultYear);
    setTargetDate(goal?.targetDate ?? '');
    setStatus(goal?.status ?? 'active');
    setTargetValue(goal?.targetValue?.toString() ?? '');
    setCurrentValue(goal?.currentValue?.toString() ?? '');
    setUnit(goal?.unit ?? '');
    setManualProgress((goal?.manualProgress ?? 0).toString());
  }, [open, goal, defaultYear, categories]);

  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Edit Goal' : 'New Goal'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({
            title: title.trim(),
            description: description.trim() || undefined,
            categoryId,
            year,
            targetDate: targetDate || undefined,
            status,
            targetValue: targetValue ? Number(targetValue) : undefined,
            currentValue: currentValue ? Number(currentValue) : undefined,
            unit: unit.trim() || undefined,
            manualProgress: Number(manualProgress) || 0,
          });
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Goal title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="Define a clear outcome..." />
        </div>
        <div>
          <label className="field-label">Why / context (optional)</label>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="field resize-none" />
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
            <label className="field-label">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)} className="field">
              <option value="active" className="bg-[#111114]">Active</option>
              <option value="paused" className="bg-[#111114]">Paused</option>
              <option value="completed" className="bg-[#111114]">Completed</option>
            </select>
          </div>
          <div>
            <label className="field-label">Year</label>
            <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Target date</label>
            <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="field tabular" />
          </div>
        </div>

        <div className="hairline-t pt-4">
          <div className="mb-2 text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Optional numeric target
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="field-label">Current</label>
              <input type="number" step="any" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} className="field tabular" placeholder="0" />
            </div>
            <div>
              <label className="field-label">Target</label>
              <input type="number" step="any" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} className="field tabular" placeholder="10" />
            </div>
            <div>
              <label className="field-label">Unit</label>
              <input value={unit} onChange={(e) => setUnit(e.target.value)} className="field" placeholder="labs" />
            </div>
          </div>
        </div>

        {!targetValue && (!goal || goal.milestones.length === 0) && (
          <div>
            <label className="field-label">Manual progress ({manualProgress}%)</label>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={manualProgress}
              onChange={(e) => setManualProgress(e.target.value)}
              className="w-full accent-white"
            />
          </div>
        )}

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
