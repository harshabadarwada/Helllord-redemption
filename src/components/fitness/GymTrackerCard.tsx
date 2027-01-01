import React, { useMemo, useState } from 'react';
import { Dumbbell, Plus, Trash2, TrendingUp } from 'lucide-react';
import type { GymExerciseLog, GymSet } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { uid } from '../../store/defaults';
import { computeGymExerciseTargets } from '../../utils/rpg';
import { formatReadableDate, toDateKey } from '../../utils/dates';

const STARTER_EXERCISES = ['Bench Press', 'Squat', 'Deadlift', 'Overhead Press', 'Pull-Ups', 'Barbell Row', 'Incline DB Press', 'Bicep Curl'];

export const GymTrackerCard: React.FC = () => {
  const { state, getAccentColor, addWorkout, deleteWorkout, notify } = useAppStore();
  const accent = getAccentColor('personal');
  const unit = state.settings.weightUnit;
  const inc = state.settings.gymIncrementWeight || 2.5;

  const workouts = state.personal.workouts;
  const exerciseTargets = useMemo(() => computeGymExerciseTargets(workouts, inc), [workouts, inc]);

  const [sessionTitle, setSessionTitle] = useState('Gym Session');
  const [date, setDate] = useState(toDateKey());
  const [duration, setDuration] = useState('');
  const [exercises, setExercises] = useState<GymExerciseLog[]>([]);
  const [exDraft, setExDraft] = useState('');
  const [coachBanner, setCoachBanner] = useState<{
    lower: boolean;
    headline: string;
    message: string;
    suggestion: string;
  } | null>(null);

  const addExercise = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    const prev = exerciseTargets.find((e) => e.name.toLowerCase() === clean.toLowerCase());
    const initialSet: GymSet = prev
      ? { weight: prev.targetWeight, reps: prev.targetReps }
      : { weight: 20, reps: 8 };
    setExercises((curr) => [...curr, { id: uid('ex'), name: clean, sets: [initialSet] }]);
    setExDraft('');
  };

  const addSetToExercise = (exId: string) => {
    setExercises((curr) =>
      curr.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1] || { weight: 20, reps: 8 };
        return { ...ex, sets: [...ex.sets, { ...last }] };
      })
    );
  };

  const updateSet = (exId: string, setIdx: number, patch: Partial<GymSet>) => {
    setExercises((curr) =>
      curr.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s, i) => (i === setIdx ? { ...s, ...patch } : s)),
            }
      )
    );
  };

  const removeSet = (exId: string, setIdx: number) => {
    setExercises((curr) =>
      curr.map((ex) =>
        ex.id !== exId ? ex : { ...ex, sets: ex.sets.filter((_, i) => i !== setIdx) }
      )
    );
  };

  const removeExercise = (exId: string) => {
    setExercises((curr) => curr.filter((ex) => ex.id !== exId));
  };

  const liveVolume = exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((s2, set) => s2 + (set.weight || 0) * (set.reps || 0), 0),
    0
  );
  const liveSets = exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

  const handleSaveWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    if (exercises.length === 0) return;
    addWorkout({
      title: sessionTitle.trim() || 'Gym Session',
      type: 'Gym',
      date,
      durationMinutes: duration ? Number(duration) : undefined,
      intensity: 'hard',
      exercises,
      totalVolume: Math.round(liveVolume),
    });
    const xp = 35 + liveSets * 5;
    const prevWithVol = workouts.find((w) => (w.totalVolume || 0) > 0);
    const prevVol = prevWithVol?.totalVolume ?? null;
    const roundedVol = Math.round(liveVolume);
    if (prevVol !== null && roundedVol < prevVol) {
      setCoachBanner({
        lower: true,
        headline: `LIGHTER SESSION (${roundedVol} vs ${prevVol} ${unit} vol)`,
        message: 'Great job showing up! Deload or low-energy sessions still build lifelong strength.',
        suggestion: 'Next session: aim to recover with 7.5h sleep + extra protein, then add +1 rep on your first compound lift.',
      });
    } else if (prevVol !== null && roundedVol > prevVol) {
      setCoachBanner({
        lower: false,
        headline: `VOLUME PR (+${roundedVol - prevVol} ${unit})`,
        message: `You beat your last workout volume (${prevVol} ${unit}) with ${roundedVol} ${unit}!`,
        suggestion: 'Progressive overload in action — keep form strict and lock in recovery tonight.',
      });
    } else {
      setCoachBanner({
        lower: false,
        headline: `BASELINE LOGGED (${roundedVol} ${unit} vol)`,
        message: 'Your gym overload curve has started! Every exercise target is now saved.',
        suggestion: 'Next time aim for +1 clean rep per set, or +2.5 kg once you hit 10 reps.',
      });
    }
    notify(`[ SYSTEM ] +${xp} XP · Gym session saved (${roundedVol} ${unit} vol)`);
    setExercises([]);
    setDuration('');
  };

  return (
    <section className="sys-panel space-y-5 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase" style={{ color: accent }}>
            <Dumbbell className="h-3.5 w-3.5" />
            Gym · Progressive Overload
          </div>
          <p className="mt-1 text-[13px] text-[#A1A1AA]">
            Log Weight × Reps per set — the System tracks PRs and locks your next overload target.
          </p>
        </div>
        {liveVolume > 0 && (
          <div className="tabular rounded-xl border border-white/15 bg-[#141418] px-3 py-1.5 text-[12px] font-semibold text-[#F4F4F5]">
            {Math.round(liveVolume)} {unit} · {liveSets} {liveSets === 1 ? 'set' : 'sets'}
          </div>
        )}
      </div>

      {/* Live Exercise Targets (from your real history) */}
      {exerciseTargets.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            Your Next Targets (Beat Last Time)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {exerciseTargets.slice(0, 6).map((ex) => (
              <button
                key={ex.name}
                type="button"
                onClick={() => addExercise(ex.name)}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#141418] px-3.5 py-2.5 text-left transition hover:border-white/25"
              >
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-[#F4F4F5]">{ex.name}</div>
                  <div className="tabular text-[11px] text-[#71717A]">
                    Last: {ex.lastBestWeight} {unit} × {ex.lastBestReps} · PR {ex.allTimeMaxWeight} {unit}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="tabular inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: accent }}>
                    <TrendingUp className="h-3 w-3" />
                    {ex.targetWeight} {unit} × {ex.targetReps}
                  </div>
                  <div className="text-[9.5px] text-[#71717A]">+ Tap to add</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Session Builder */}
      <form onSubmit={handleSaveWorkout} className="space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            placeholder="Push / Pull / Legs..."
            className="field text-[13.5px]"
          />
          <input
            type="number"
            inputMode="numeric"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Duration (min)"
            className="field tabular text-[13.5px]"
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="field tabular text-[13.5px]"
          />
        </div>

        {/* Add Exercise Bar + Quick Chips */}
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={exDraft}
              onChange={(e) => setExDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addExercise(exDraft);
                }
              }}
              placeholder="Add exercise (e.g. Bench Press, Squat)..."
              className="field text-[13.5px]"
            />
            <button
              type="button"
              onClick={() => addExercise(exDraft)}
              disabled={!exDraft.trim()}
              className="btn-ghost shrink-0 px-3"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STARTER_EXERCISES.filter(
              (n) => !exercises.some((e) => e.name.toLowerCase() === n.toLowerCase())
            ).map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => addExercise(name)}
                className="rounded-full border border-white/[0.08] bg-[#141418] px-2.5 py-1 text-[11px] text-[#A1A1AA] transition hover:border-white/20 hover:text-[#F4F4F5]"
              >
                + {name}
              </button>
            ))}
          </div>
        </div>

        {/* Active Exercises & Sets */}
        {exercises.length > 0 && (
          <div className="space-y-3">
            {exercises.map((ex) => {
              const target = exerciseTargets.find((t) => t.name.toLowerCase() === ex.name.toLowerCase());
              return (
                <div key={ex.id} className="rounded-xl border border-white/[0.09] bg-[#141418] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[14px] font-semibold text-[#F4F4F5]">{ex.name}</span>
                      {target && (
                        <span className="tabular ml-2 text-[11px]" style={{ color: accent }}>
                          Target: {target.targetWeight} {unit} × {target.targetReps}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeExercise(ex.id)}
                      className="text-[#52525B] hover:text-[#E49595]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {ex.sets.map((s, idx) => (
                      <div key={idx} className="grid grid-cols-12 items-center gap-2">
                        <span className="tabular col-span-2 text-[11px] font-medium text-[#71717A]">
                          SET {idx + 1}
                        </span>
                        <div className="col-span-4 flex items-center gap-1">
                          <input
                            type="number"
                            step="0.5"
                            inputMode="decimal"
                            value={s.weight}
                            onChange={(e) => updateSet(ex.id, idx, { weight: Number(e.target.value) })}
                            className="field tabular py-1.5 text-center text-[13px]"
                          />
                          <span className="text-[10.5px] text-[#71717A]">{unit}</span>
                        </div>
                        <div className="col-span-4 flex items-center gap-1">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={s.reps}
                            onChange={(e) => updateSet(ex.id, idx, { reps: Number(e.target.value) })}
                            className="field tabular py-1.5 text-center text-[13px]"
                          />
                          <span className="text-[10.5px] text-[#71717A]">reps</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSet(ex.id, idx)}
                          className="col-span-2 flex justify-end text-[#52525B] hover:text-[#E49595]"
                          aria-label="Remove set"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => addSetToExercise(ex.id)}
                    className="w-full rounded-lg border border-dashed border-white/[0.12] py-1.5 text-[11.5px] font-medium text-[#A1A1AA] transition hover:border-white/25 hover:text-[#F4F4F5]"
                  >
                    + Add Set
                  </button>
                </div>
              );
            })}

            <button type="submit" className="btn-primary w-full">
              Save Gym Session (+{35 + liveSets * 5} XP)
            </button>
          </div>
        )}
      </form>

      {/* Persistent post-save System Coach feedback */}
      {coachBanner && (
        <div
          className="space-y-1.5 rounded-xl border p-4"
          style={{
            borderColor: coachBanner.lower ? 'rgba(212,123,123,0.4)' : accent,
            backgroundColor: coachBanner.lower ? 'rgba(212,123,123,0.1)' : 'rgba(56,189,248,0.1)',
          }}
        >
          <div
            className="text-[10.5px] font-bold tracking-[0.12em] uppercase"
            style={{ color: coachBanner.lower ? '#E49595' : accent }}
          >
            [ SYSTEM COACH · {coachBanner.headline} ]
          </div>
          <p className="text-[13.5px] font-medium text-[#F4F4F5]">{coachBanner.message}</p>
          <p className="text-[12.5px] text-[#D4D4D8]">{coachBanner.suggestion}</p>
        </div>
      )}

      {/* Recent Gym Sessions */}
      {workouts.filter((w) => (w.exercises?.length ?? 0) > 0).length > 0 && (
        <div className="hairline-t space-y-2 pt-3">
          <div className="text-[10.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            Recent Lifts
          </div>
          {workouts
            .filter((w) => (w.exercises?.length ?? 0) > 0)
            .slice(0, 4)
            .map((w) => (
              <div key={w.id} className="flex items-start justify-between gap-3 rounded-xl bg-[#101013] px-3.5 py-2.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-[#F4F4F5]">{w.title}</span>
                    {w.totalVolume != null && (
                      <span className="tabular text-[11px] font-medium" style={{ color: accent }}>
                        {w.totalVolume} {unit} vol
                      </span>
                    )}
                  </div>
                  <div className="tabular text-[11px] text-[#71717A]">
                    {formatReadableDate(w.date)} ·{' '}
                    {(w.exercises || []).map((e) => `${e.name} (${e.sets.length}s)`).join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteWorkout(w.id)}
                  className="p-1 text-[#52525B] hover:text-[#E49595]"
                  aria-label="Delete workout"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
        </div>
      )}
    </section>
  );
};
