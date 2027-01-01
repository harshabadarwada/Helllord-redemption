import React, { useMemo, useState } from 'react';
import { Activity, Award, Clock, Dumbbell, Plus, Trash2 } from 'lucide-react';
import type { DomainSpace, GrowthLog, WorkoutLog } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { formatReadableDate, toDateKey } from '../../utils/dates';
import { EmptyState } from '../ui/EmptyState';
import { Segmented } from '../ui/Segmented';
import { Sheet } from '../ui/Sheet';
import { RunTrackerCard } from '../fitness/RunTrackerCard';
import { GymTrackerCard } from '../fitness/GymTrackerCard';

export const LogsView: React.FC<{ space: DomainSpace }> = ({ space }) => {
  const {
    state,
    getSpaceData,
    getAccentColor,
    addGrowthLog,
    deleteGrowthLog,
    addWorkout,
    deleteWorkout,
    upsertBodyLog,
    deleteBodyLog,
    notify,
  } = useAppStore();

  const data = getSpaceData(space);
  const accent = getAccentColor(space);
  const [subTab, setSubTab] = useState<'fitness' | 'skills'>(space === 'personal' ? 'fitness' : 'skills');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [growthSheetOpen, setGrowthSheetOpen] = useState(false);
  const [workoutSheetOpen, setWorkoutSheetOpen] = useState(false);
  const [bodySheetOpen, setBodySheetOpen] = useState(false);

  const skillTags = state.settings.skillTags[space];

  const filteredGrowth = useMemo(
    () =>
      data.growthLogs.filter((l) => tagFilter === 'all' || l.tag === tagFilter),
    [data.growthLogs, tagFilter]
  );

  const totalMinutes = useMemo(
    () => filteredGrowth.reduce((sum, l) => sum + (l.durationMinutes || 0), 0),
    [filteredGrowth]
  );

  const totalWorkoutMinutes = useMemo(
    () => state.personal.workouts.reduce((sum, w) => sum + (w.durationMinutes || 0), 0),
    [state.personal.workouts]
  );

  const latestBody = state.personal.bodyLogs[0] || null;

  return (
    <div className="animate-view space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">
            {space === 'personal' ? 'Body & Skills' : 'Skills & Wins'}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#71717A]">
            {space === 'personal'
              ? 'Fitness, sleep, nutrition, guitar, cybersecurity & meaningful experiences.'
              : 'Track career achievements, certifications & skill-building sessions.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            space === 'personal' && subTab === 'fitness'
              ? setWorkoutSheetOpen(true)
              : setGrowthSheetOpen(true)
          }
          className="btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          {space === 'personal' && subTab === 'fitness'
            ? 'Log Workout'
            : space === 'work'
            ? 'Add Entry'
            : 'Log Session'}
        </button>
      </header>

      {space === 'personal' && (
        <Segmented
          options={[
            { value: 'fitness', label: 'Fitness & Body' },
            { value: 'skills', label: 'Skills & Life' },
          ]}
          value={subTab}
          onChange={setSubTab}
          size="sm"
        />
      )}

      {/* PERSONAL: Running No-Decrease, Gym Progressive Overload & Daily Body Logs */}
      {space === 'personal' && subTab === 'fitness' && (
        <div className="space-y-6">
          <RunTrackerCard />
          <GymTrackerCard />

          <div className="grid grid-cols-3 gap-4 border-b border-white/[0.06] pb-5">
            <div>
              <div className="text-[11px] text-[#71717A]">Workouts</div>
              <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
                {state.personal.workouts.length}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#71717A]">Total time</div>
              <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
                {totalWorkoutMinutes > 0 ? `${Math.round((totalWorkoutMinutes / 60) * 10) / 10}h` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#71717A]">Latest weight</div>
              <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
                {latestBody?.weight != null ? `${latestBody.weight} ${state.settings.weightUnit}` : '—'}
              </div>
            </div>
          </div>

          {/* Workouts */}
          <section className="space-y-3">
            <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
              Workout Log
            </h2>
            {state.personal.workouts.length === 0 ? (
              <EmptyState
                icon={<Dumbbell className="h-7 w-7" />}
                title="No workouts logged yet"
                description="Record strength, cardio, mobility or sport sessions to see your training volume grow."
                actionLabel="+ Log Workout"
                onAction={() => setWorkoutSheetOpen(true)}
              />
            ) : (
              <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                {state.personal.workouts.map((w) => (
                  <div key={w.id} className="flex items-start justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14.5px] font-medium text-[#F4F4F5]">{w.title}</span>
                        <span className="rounded-full border border-white/[0.08] px-2 py-0.5 text-[10.5px] text-[#A1A1AA]">
                          {w.type}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#71717A]">
                        <span className="tabular">{formatReadableDate(w.date)}</span>
                        {w.durationMinutes != null && (
                          <>
                            <span>·</span>
                            <span className="tabular">{w.durationMinutes} min</span>
                          </>
                        )}
                        {w.intensity && (
                          <>
                            <span>·</span>
                            <span className="capitalize">{w.intensity}</span>
                          </>
                        )}
                      </div>
                      {w.notes && <p className="mt-1 text-[12.5px] text-[#A1A1AA]">{w.notes}</p>}
                    </div>
                    <button
                      type="button"
                      aria-label="Delete workout"
                      onClick={() => deleteWorkout(w.id)}
                      className="p-1 text-[#3F3F46] hover:text-[#E49595]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Body / Sleep / Nutrition History */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
                Sleep, Physique & Nutrition Logs
              </h2>
              <button
                type="button"
                onClick={() => setBodySheetOpen(true)}
                className="text-[12px] text-[#A1A1AA] hover:text-[#F4F4F5]"
              >
                + Add check-in
              </button>
            </div>
            {state.personal.bodyLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.08] px-5 py-6 text-center text-[13px] text-[#71717A]">
                No daily check-ins recorded yet. Track sleep, weight, protein, calories, energy & mindset notes.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
                {state.personal.bodyLogs.map((b) => (
                  <div key={b.id} className="flex items-start justify-between gap-4 py-3.5">
                    <div className="min-w-0 space-y-1">
                      <div className="tabular text-[13px] font-medium text-[#E4E4E7]">
                        {formatReadableDate(b.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                      </div>
                      <div className="tabular flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[#A1A1AA]">
                        {b.sleepHours != null && <span>Sleep {b.sleepHours}h</span>}
                        {b.weight != null && <span>{b.weight} {state.settings.weightUnit}</span>}
                        {b.calories != null && <span>{b.calories} kcal</span>}
                        {b.proteinGrams != null && <span>{b.proteinGrams}g protein</span>}
                        {b.waterLiters != null && <span>{b.waterLiters}L water</span>}
                        {b.energy != null && <span>Energy {b.energy}/5</span>}
                        {b.mood != null && <span>Mood {b.mood}/5</span>}
                      </div>
                      {b.nutritionNotes && <p className="text-[12px] text-[#71717A]">{b.nutritionNotes}</p>}
                      {b.mindsetNotes && <p className="text-[12px] italic text-[#71717A]">{b.mindsetNotes}</p>}
                    </div>
                    <button
                      type="button"
                      aria-label="Delete check-in"
                      onClick={() => deleteBodyLog(b.date)}
                      className="p-1 text-[#3F3F46] hover:text-[#E49595]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SKILLS, LEARNING, CREATIVE, EXPERIENCES (Personal) / ACHIEVEMENTS (Work) */}
      {(space === 'work' || subTab === 'skills') && (
        <div className="space-y-6">
          {/* Tag filter pills */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTagFilter('all')}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                tagFilter === 'all'
                  ? 'border-white/25 bg-[#F4F4F5] text-[#09090B]'
                  : 'border-white/[0.08] bg-[#111114] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              All
            </button>
            {skillTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
                  tagFilter === tag
                    ? 'border-white/25 bg-[#F4F4F5] text-[#09090B]'
                    : 'border-white/[0.08] bg-[#111114] text-[#A1A1AA] hover:text-[#F4F4F5]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {filteredGrowth.length > 0 && (
            <div className="grid grid-cols-2 gap-4 border-b border-white/[0.06] pb-5">
              <div>
                <div className="text-[11px] text-[#71717A]">Entries</div>
                <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
                  {filteredGrowth.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#71717A]">Focused time</div>
                <div className="tabular mt-1 text-[20px] font-semibold text-[#F4F4F5]">
                  {totalMinutes > 0 ? `${Math.round((totalMinutes / 60) * 10) / 10}h` : '—'}
                </div>
              </div>
            </div>
          )}

          {filteredGrowth.length === 0 ? (
            <EmptyState
              icon={space === 'work' ? <Award className="h-7 w-7" /> : <Activity className="h-7 w-7" />}
              title={
                space === 'work'
                  ? 'No achievements or skill logs yet'
                  : tagFilter === 'all'
                  ? 'No learning or life entries yet'
                  : `No ${tagFilter} sessions yet`
              }
              description={
                space === 'work'
                  ? 'Capture wins, shipped launches, feedback & technical growth while they are fresh.'
                  : 'Log practice sessions for Guitar, Cybersecurity, creative work or memorable family experiences.'
              }
              actionLabel={space === 'work' ? '+ Add Entry' : '+ Log Session'}
              onAction={() => setGrowthSheetOpen(true)}
            />
          ) : (
            <div className="divide-y divide-white/[0.06] border-t border-b border-white/[0.06]">
              {filteredGrowth.map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14.5px] font-medium text-[#F4F4F5]">{log.title}</span>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10.5px] font-medium"
                        style={{ borderColor: 'rgba(255,255,255,0.1)', color: accent }}
                      >
                        {log.tag}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#71717A]">
                      <span className="tabular">{formatReadableDate(log.date)}</span>
                      <span>·</span>
                      <span className="capitalize">{log.kind}</span>
                      {log.durationMinutes != null && (
                        <>
                          <span>·</span>
                          <span className="tabular inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {log.durationMinutes} min
                          </span>
                        </>
                      )}
                    </div>
                    {log.notes && <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#A1A1AA]">{log.notes}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label="Delete log"
                    onClick={() => deleteGrowthLog(space, log.id)}
                    className="p-1 text-[#3F3F46] hover:text-[#E49595]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Growth Log Sheet */}
      <GrowthLogSheet
        open={growthSheetOpen}
        space={space}
        tags={skillTags}
        onClose={() => setGrowthSheetOpen(false)}
        onSave={(payload) => {
          addGrowthLog(space, payload);
          setGrowthSheetOpen(false);
          notify('Entry saved');
        }}
      />

      {/* Workout Sheet */}
      <WorkoutSheet
        open={workoutSheetOpen}
        types={state.settings.workoutTypes}
        onClose={() => setWorkoutSheetOpen(false)}
        onSave={(payload) => {
          addWorkout(payload);
          setWorkoutSheetOpen(false);
          notify('Workout logged');
        }}
      />

      {/* Quick Body Sheet */}
      <SimpleBodySheet
        open={bodySheetOpen}
        unit={state.settings.weightUnit}
        onClose={() => setBodySheetOpen(false)}
        onSave={(log) => {
          upsertBodyLog(log);
          setBodySheetOpen(false);
          notify('Check-in saved');
        }}
      />
    </div>
  );
};

const GrowthLogSheet: React.FC<{
  open: boolean;
  space: DomainSpace;
  tags: string[];
  onClose: () => void;
  onSave: (payload: Omit<GrowthLog, 'id' | 'space' | 'createdAt'>) => void;
}> = ({ open, space, tags, onClose, onSave }) => {
  const [kind, setKind] = useState<GrowthLog['kind']>(space === 'work' ? 'achievement' : 'skill');
  const [tag, setTag] = useState(tags[0] || 'General');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(toDateKey());
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setKind(space === 'work' ? 'achievement' : 'skill');
    setTag(tags[0] || 'General');
    setTitle('');
    setDate(toDateKey());
    setDuration('');
    setNotes('');
  }, [open, space, tags]);

  return (
    <Sheet open={open} onClose={onClose} title={space === 'work' ? 'Log Skill or Achievement' : 'Log Learning or Experience'}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({
            kind,
            tag,
            title: title.trim(),
            date,
            durationMinutes: duration ? Number(duration) : undefined,
            notes: notes.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Type</label>
            <select value={kind} onChange={(e) => setKind(e.target.value as GrowthLog['kind'])} className="field">
              <option value="skill" className="bg-[#111114]">Skill / Learning</option>
              <option value="achievement" className="bg-[#111114]">Achievement / Win</option>
              {space === 'personal' && (
                <>
                  <option value="creative" className="bg-[#111114]">Content / Creative</option>
                  <option value="experience" className="bg-[#111114]">Family / Experience</option>
                </>
              )}
            </select>
          </div>
          <div>
            <label className="field-label">Tag</label>
            <select value={tag} onChange={(e) => setTag(e.target.value)} className="field">
              {tags.map((t) => (
                <option key={t} value={t} className="bg-[#111114]">{t}</option>
              ))}
              <option value="General" className="bg-[#111114]">General</option>
            </select>
          </div>
        </div>
        <div>
          <label className="field-label">Title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder={space === 'work' ? 'What did you achieve or learn?' : 'e.g. Practiced fingerpicking'} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Duration (min)</label>
            <input type="number" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} className="field tabular" placeholder="Optional" />
          </div>
        </div>
        <div>
          <label className="field-label">Notes</label>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="field resize-none" placeholder="Key takeaways or memory..." />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </Sheet>
  );
};

const WorkoutSheet: React.FC<{
  open: boolean;
  types: string[];
  onClose: () => void;
  onSave: (payload: Omit<WorkoutLog, 'id' | 'createdAt'>) => void;
}> = ({ open, types, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [type, setType] = useState(types[0] || 'Strength');
  const [date, setDate] = useState(toDateKey());
  const [duration, setDuration] = useState('');
  const [intensity, setIntensity] = useState<'easy' | 'moderate' | 'hard'>('moderate');
  const [notes, setNotes] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setTitle('');
    setDuration('');
    setNotes('');
    setDate(toDateKey());
    setType(types[0] || 'Strength');
    setIntensity('moderate');
  }, [open, types]);

  return (
    <Sheet open={open} onClose={onClose} title="Log Workout">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({
            title: title.trim(),
            type,
            date,
            durationMinutes: duration ? Number(duration) : undefined,
            intensity,
            notes: notes.trim() || undefined,
          });
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Session title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="e.g. Upper body push" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="field">
              {types.map((t) => (
                <option key={t} value={t} className="bg-[#111114]">{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Duration (min)</label>
            <input type="number" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} className="field tabular" placeholder="60" />
          </div>
          <div>
            <label className="field-label">Intensity</label>
            <select value={intensity} onChange={(e) => setIntensity(e.target.value as 'easy' | 'moderate' | 'hard')} className="field">
              <option value="easy" className="bg-[#111114]">Easy</option>
              <option value="moderate" className="bg-[#111114]">Moderate</option>
              <option value="hard" className="bg-[#111114]">Hard</option>
            </select>
          </div>
        </div>
        <div>
          <label className="field-label">Exercises / notes</label>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="field resize-none" placeholder="Sets, reps, PRs or how you felt..." />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </Sheet>
  );
};

const SimpleBodySheet: React.FC<{
  open: boolean;
  unit: 'kg' | 'lb';
  onClose: () => void;
  onSave: (log: {
    date: string;
    sleepHours?: number;
    weight?: number;
    calories?: number;
    proteinGrams?: number;
    waterLiters?: number;
    energy?: number;
    mood?: number;
    nutritionNotes?: string;
    mindsetNotes?: string;
  }) => void;
}> = ({ open, unit, onClose, onSave }) => {
  const [date, setDate] = useState(toDateKey());
  const [sleep, setSleep] = useState('');
  const [weight, setWeight] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [water, setWater] = useState('');
  const [nutritionNotes, setNutritionNotes] = useState('');
  const [mindsetNotes, setMindsetNotes] = useState('');

  const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

  return (
    <Sheet open={open} onClose={onClose} title="Body & Health Check-in">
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
            nutritionNotes: nutritionNotes.trim() || undefined,
            mindsetNotes: mindsetNotes.trim() || undefined,
          });
          setSleep('');
          setWeight('');
          setCalories('');
          setProtein('');
          setWater('');
          setNutritionNotes('');
          setMindsetNotes('');
        }}
        className="space-y-4"
      >
        <div>
          <label className="field-label">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field tabular" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Sleep (h)</label>
            <input type="number" step="0.1" inputMode="decimal" value={sleep} onChange={(e) => setSleep(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Weight ({unit})</label>
            <input type="number" step="0.1" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Calories</label>
            <input type="number" inputMode="numeric" value={calories} onChange={(e) => setCalories(e.target.value)} className="field tabular" />
          </div>
          <div>
            <label className="field-label">Protein (g)</label>
            <input type="number" inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} className="field tabular" />
          </div>
        </div>
        <div>
          <label className="field-label">Water (L)</label>
          <input type="number" step="0.1" inputMode="decimal" value={water} onChange={(e) => setWater(e.target.value)} className="field tabular" />
        </div>
        <div>
          <label className="field-label">Nutrition note</label>
          <textarea rows={2} value={nutritionNotes} onChange={(e) => setNutritionNotes(e.target.value)} className="field resize-none" />
        </div>
        <div>
          <label className="field-label">Mindset note</label>
          <textarea rows={2} value={mindsetNotes} onChange={(e) => setMindsetNotes(e.target.value)} className="field resize-none" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </Sheet>
  );
};
