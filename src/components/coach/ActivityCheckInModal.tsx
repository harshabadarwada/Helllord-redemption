import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import type { DomainSpace, Habit } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import {
  evaluateActivityCoach,
  getLastHabitLog,
  inferHabitMetric,
  roundClean,
} from '../../utils/coach';
import { formatReadableDate } from '../../utils/dates';
import { Sheet } from '../ui/Sheet';

interface ActivityCheckInModalProps {
  habit: Habit | null;
  space: DomainSpace;
  dateKey: string;
  onClose: () => void;
}

export const ActivityCheckInModal: React.FC<ActivityCheckInModalProps> = ({
  habit,
  space,
  dateKey,
  onClose,
}) => {
  const { getAccentColor, logHabitProgress, toggleHabitDate, notify } = useAppStore();
  const accent = getAccentColor(space);

  const spec = useMemo(() => (habit ? inferHabitMetric(habit) : null), [habit]);
  const lastInfo = useMemo(
    () => (habit ? getLastHabitLog(habit, dateKey) : null),
    [habit, dateKey]
  );
  const existingToday = habit?.logsByDate?.[dateKey] || null;
  const isAlreadyChecked = Boolean(habit && habit.completedDates.includes(dateKey));

  const recommendedTarget = useMemo(() => {
    if (!spec) return 1;
    if (lastInfo?.log.value) return roundClean(lastInfo.log.value + spec.improvementStep);
    return spec.defaultValue;
  }, [lastInfo, spec]);

  const [valStr, setValStr] = useState('');
  const [note, setNote] = useState('');
  const [submittedVerdict, setSubmittedVerdict] = useState<ReturnType<typeof evaluateActivityCoach> | null>(null);

  useEffect(() => {
    if (!habit || !spec) return;
    setSubmittedVerdict(null);
    setValStr(
      existingToday?.value !== undefined
        ? String(existingToday.value)
        : String(recommendedTarget)
    );
    setNote(existingToday?.note || '');
  }, [habit, spec, dateKey, existingToday, recommendedTarget]);

  if (!habit || !spec) return null;

  const numericVal = Number(valStr);
  const liveCoach =
    numericVal > 0
      ? evaluateActivityCoach(habit.name, numericVal, lastInfo?.log.value ?? null, spec)
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numericVal || numericVal <= 0) return;
    logHabitProgress(space, habit.id, dateKey, roundClean(numericVal), spec.unit, note);
    const verdict = evaluateActivityCoach(habit.name, numericVal, lastInfo?.log.value ?? null, spec);
    setSubmittedVerdict(verdict);
    notify(`[ SYSTEM ] +12 XP · ${verdict.headline}`);
  };

  const handleRemoveDay = () => {
    toggleHabitDate(space, habit.id, dateKey);
    notify(`Unchecked ${habit.name}`);
    onClose();
  };

  const presetValues = Array.from(
    new Set(
      [
        lastInfo ? roundClean(Math.max(spec.step, lastInfo.log.value - spec.improvementStep)) : null,
        lastInfo ? roundClean(lastInfo.log.value) : spec.defaultValue,
        recommendedTarget,
        roundClean(recommendedTarget + spec.improvementStep),
      ].filter((v): v is number => v !== null && v > 0)
    )
  );

  const activeFeedback = submittedVerdict || liveCoach;
  const isLower = activeFeedback?.tier === 'lower';
  const isBeat = activeFeedback?.tier === 'beat';

  return (
    <Sheet
      open={Boolean(habit)}
      onClose={onClose}
      title={habit.name}
      subtitle={`${formatReadableDate(dateKey, { weekday: 'short', month: 'short', day: 'numeric' })} · Log real output, no empty clicks`}
      maxWidthClass="md:max-w-[460px]"
    >
      {submittedVerdict ? (
        <div className="space-y-4">
          <div
            className="space-y-2 rounded-2xl border p-4"
            style={{
              borderColor: isLower ? 'rgba(212,123,123,0.4)' : accent,
              backgroundColor: isLower ? 'rgba(212,123,123,0.1)' : 'rgba(56,189,248,0.1)',
            }}
          >
            <div
              className="flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] uppercase"
              style={{ color: isLower ? '#E49595' : accent }}
            >
              {isLower ? <TrendingDown className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              [ SYSTEM · {submittedVerdict.headline} ]
            </div>
            <p className="text-[14px] font-medium leading-relaxed text-[#F4F4F5]">
              {submittedVerdict.message}
            </p>
            <p className="text-[13px] leading-relaxed text-[#D4D4D8]">
              <span className="font-semibold">Next move:</span> {submittedVerdict.suggestion}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-primary w-full">
            Got it · Continue
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Last session vs Recommended target */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-white/[0.08] bg-[#141418] px-3.5 py-2.5">
              <div className="text-[10.5px] text-[#71717A] uppercase">Last session</div>
              <div className="tabular mt-0.5 text-[15px] font-semibold text-[#F4F4F5]">
                {lastInfo ? `${lastInfo.log.value} ${lastInfo.log.unit}` : 'First time'}
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.12] bg-[#141418] px-3.5 py-2.5">
              <div className="text-[10.5px] uppercase" style={{ color: accent }}>Target today</div>
              <div className="tabular mt-0.5 text-[15px] font-bold" style={{ color: accent }}>
                {recommendedTarget} {spec.unit}
              </div>
            </div>
          </div>

          {/* Ask the user how much */}
          <div>
            <label className="field-label">{spec.question}</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="any"
                min="0.05"
                inputMode="decimal"
                required
                autoFocus
                value={valStr}
                onChange={(e) => setValStr(e.target.value)}
                placeholder={spec.placeholder}
                className="field tabular text-[18px] font-bold"
              />
              <span className="shrink-0 rounded-xl border border-white/[0.08] bg-[#141418] px-3.5 py-3 text-[13px] font-semibold text-[#D4D4D8]">
                {spec.unit}
              </span>
            </div>

            {/* 1-tap amount chips */}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {presetValues.map((pv) => (
                <button
                  key={pv}
                  type="button"
                  onClick={() => setValStr(String(pv))}
                  className={`tabular rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
                    Number(valStr) === pv
                      ? 'border-transparent text-[#030712]'
                      : 'border-white/[0.08] bg-[#141418] text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                  style={Number(valStr) === pv ? { backgroundColor: accent } : undefined}
                >
                  {pv} {spec.unit}
                </button>
              ))}
            </div>
          </div>

          {/* Live System Coach Preview */}
          {liveCoach && (
            <div
              className="space-y-1 rounded-xl border px-3.5 py-3 text-[12.5px]"
              style={{
                borderColor: isLower
                  ? 'rgba(212,123,123,0.35)'
                  : isBeat
                  ? accent
                  : 'rgba(255,255,255,0.1)',
                backgroundColor: isLower
                  ? 'rgba(212,123,123,0.09)'
                  : isBeat
                  ? 'rgba(56,189,248,0.09)'
                  : 'rgba(255,255,255,0.03)',
              }}
            >
              <div
                className="flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.1em] uppercase"
                style={{ color: isLower ? '#E49595' : accent }}
              >
                {isLower ? <TrendingDown className="h-3.5 w-3.5" /> : <TrendingUp className="h-3.5 w-3.5" />}
                {liveCoach.headline}
              </div>
              <p className="text-[#E4E4E7]">{liveCoach.message}</p>
              <p className="text-[#A1A1AA]">{liveCoach.suggestion}</p>
            </div>
          )}

          <div>
            <label className="field-label">Quick note (optional)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="How did it feel? What will you improve next time?"
              className="field text-[13px]"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {isAlreadyChecked ? (
              <button type="button" onClick={handleRemoveDay} className="btn-danger px-3 py-2 text-[12px]">
                <Trash2 className="h-3.5 w-3.5" />
                Uncheck Day
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
              <button type="submit" disabled={!numericVal || numericVal <= 0} className="btn-primary">
                Save &amp; Log
              </button>
            </div>
          </div>
        </form>
      )}
    </Sheet>
  );
};
