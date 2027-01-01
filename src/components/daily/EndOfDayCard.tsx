import React, { useEffect, useState } from 'react';
import { CheckCircle2, NotebookPen } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatReadableDate, toDateKey } from '../../utils/dates';

export const EndOfDayCard: React.FC<{ dateKey?: string }> = ({ dateKey = toDateKey() }) => {
  const { state, getAccentColor, upsertEndOfDay } = useAppStore();
  const accent = getAccentColor('life');
  const existing = state.endOfDayLogs[dateKey];

  const [t1, setT1] = useState(existing?.things[0] || '');
  const [t2, setT2] = useState(existing?.things[1] || '');
  const [t3, setT3] = useState(existing?.things[2] || '');
  const [note, setNote] = useState(existing?.note || '');
  const [mood, setMood] = useState(existing?.mood || 0);

  useEffect(() => {
    setT1(existing?.things[0] || '');
    setT2(existing?.things[1] || '');
    setT3(existing?.things[2] || '');
    setNote(existing?.note || '');
    setMood(existing?.mood || 0);
  }, [dateKey, existing]);

  const filledCount = [t1, t2, t3].filter((t) => t.trim().length > 0).length;
  const sealed = Boolean(existing && existing.things.every((t) => t.trim().length > 0));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    upsertEndOfDay({
      date: dateKey,
      things: [t1.trim(), t2.trim(), t3.trim()],
      note: note.trim() || undefined,
      mood: mood || undefined,
    });
  };

  return (
    <section className="sys-panel space-y-4 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
            <NotebookPen className="h-3.5 w-3.5" />
            End of Day · 3 Things Covered
          </div>
          <p className="mt-0.5 text-[12px] text-[#71717A]">
            {formatReadableDate(dateKey, { weekday: 'short', month: 'short', day: 'numeric' })} · Close your day inside your personal diary.
          </p>
        </div>

        <span
          className={`tabular inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
            sealed ? 'border-transparent text-[#030712]' : 'border-white/[0.1] text-[#A1A1AA]'
          }`}
          style={sealed ? { backgroundColor: accent } : undefined}
        >
          {sealed && <CheckCircle2 className="h-3 w-3" />}
          {sealed ? 'SEALED (+30 XP)' : `${filledCount} / 3`}
        </span>
      </div>

      <form onSubmit={handleSave} className="space-y-2.5">
        <div className="flex items-center gap-2.5">
          <span className="tabular w-5 text-center text-[12px] font-bold" style={{ color: accent }}>1</span>
          <input
            value={t1}
            onChange={(e) => setT1(e.target.value)}
            placeholder="First thing covered today..."
            className="field py-2.5 text-[13.5px]"
          />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="tabular w-5 text-center text-[12px] font-bold" style={{ color: accent }}>2</span>
          <input
            value={t2}
            onChange={(e) => setT2(e.target.value)}
            placeholder="Second thing covered today..."
            className="field py-2.5 text-[13.5px]"
          />
        </div>
        <div className="flex items-center gap-2.5">
          <span className="tabular w-5 text-center text-[12px] font-bold" style={{ color: accent }}>3</span>
          <input
            value={t3}
            onChange={(e) => setT3(e.target.value)}
            placeholder="Third thing covered today..."
            className="field py-2.5 text-[13.5px]"
          />
        </div>

        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Personal diary note — how did today feel, any lesson or win?"
          className="field resize-none text-[13px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1">
            <span className="mr-1.5 text-[11px] text-[#71717A]">Mood</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setMood(mood === n ? 0 : n)}
                className={`tabular flex h-7 w-7 items-center justify-center rounded-lg border text-[11.5px] font-semibold transition ${
                  mood === n ? 'border-transparent text-[#030712]' : 'border-white/[0.08] text-[#71717A] hover:text-[#F4F4F5]'
                }`}
                style={mood === n ? { backgroundColor: accent } : undefined}
              >
                {n}
              </button>
            ))}
          </div>

          <button type="submit" disabled={filledCount === 0 && !note.trim()} className="btn-primary px-4 py-2 text-[13px]">
            {sealed ? 'Update Day Log' : 'Seal Day'}
          </button>
        </div>
      </form>
    </section>
  );
};
