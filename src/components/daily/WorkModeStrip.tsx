import React, { useMemo, useState } from 'react';
import { Building2, CalendarOff, ChevronDown, Home } from 'lucide-react';
import type { WorkMode } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { addDays, getDayOfYear, toDateKey } from '../../utils/dates';

const MODE_META: Record<WorkMode, { label: string; short: string; icon: React.FC<{ className?: string }> }> = {
  office: { label: 'In Office', short: 'Office', icon: Building2 },
  wfh: { label: 'Work From Home', short: 'WFH', icon: Home },
  leave: { label: 'Leave', short: 'Leave', icon: CalendarOff },
};

const WEEKDAYS = [
  { dow: 1, label: 'Mon' },
  { dow: 2, label: 'Tue' },
  { dow: 3, label: 'Wed' },
  { dow: 4, label: 'Thu' },
  { dow: 5, label: 'Fri' },
];

export const WorkModeStrip: React.FC<{ dateKey?: string; compact?: boolean }> = ({
  dateKey = toDateKey(),
  compact = false,
}) => {
  const { state, getAccentColor, getEffectiveWorkMode, setWorkModeForDate, setDefaultWeekWorkMode } =
    useAppStore();
  const [editPattern, setEditPattern] = useState(false);

  const accent = getAccentColor('work');
  const activeMode = getEffectiveWorkMode(dateKey);

  // Tally Office / WFH / Leave for 2027 up to today (plus explicit overrides)
  const ytdCounts = useMemo(() => {
    const today = toDateKey();
    const year = state.settings.activeYear;
    let office = 0;
    let wfh = 0;
    let leave = 0;

    if (today.startsWith(`${year}-`)) {
      const daysElapsed = Math.min(365, Math.max(1, getDayOfYear(today)));
      for (let i = 0; i < daysElapsed; i++) {
        const dKey = addDays(`${year}-01-01`, i);
        const mode = getEffectiveWorkMode(dKey);
        if (mode === 'office') office += 1;
        else if (mode === 'wfh') wfh += 1;
        else if (mode === 'leave') leave += 1;
      }
    }
    return { office, wfh, leave };
  }, [state.settings.activeYear, state.settings.defaultWeekWorkMode, state.workModeLogs, getEffectiveWorkMode]);

  return (
    <section className="sys-panel space-y-3 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
            Mon – Fri Work Mode
          </div>
          <div className="tabular mt-0.5 text-[11.5px] text-[#71717A]">
            {activeMode ? `Today: ${MODE_META[activeMode].label}` : 'Weekend — set override if working'} ·{' '}
            <span className="text-[#A1A1AA]">
              Office {ytdCounts.office} · WFH {ytdCounts.wfh} · Leave {ytdCounts.leave}
            </span>
          </div>
        </div>

        {!compact && (
          <button
            type="button"
            onClick={() => setEditPattern((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 py-1 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            Default Week
            <ChevronDown className={`h-3 w-3 transition-transform ${editPattern ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {/* 1-tap toggle for selected day */}
      <div className="grid grid-cols-3 gap-2">
        {(['office', 'wfh', 'leave'] as WorkMode[]).map((mode) => {
          const meta = MODE_META[mode];
          const Icon = meta.icon;
          const active = activeMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => setWorkModeForDate(dateKey, mode)}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[12.5px] font-semibold transition active:scale-[0.98] ${
                active
                  ? 'border-transparent text-[#030712]'
                  : 'border-white/[0.08] bg-[#141418] text-[#A1A1AA] hover:border-white/20 hover:text-[#F4F4F5]'
              }`}
              style={active ? { backgroundColor: mode === 'leave' ? '#E49595' : accent } : undefined}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{meta.short}</span>
            </button>
          );
        })}
      </div>

      {/* Constant default Mon–Fri template */}
      {editPattern && (
        <div className="hairline-t space-y-2 pt-3">
          <div className="text-[10.5px] text-[#71717A]">
            Constant weekly schedule (auto-applies every week unless overridden for a day):
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {WEEKDAYS.map(({ dow, label }) => {
              const cur = state.settings.defaultWeekWorkMode?.[dow] || 'office';
              return (
                <div key={dow} className="space-y-1 text-center">
                  <div className="text-[10.5px] font-semibold text-[#A1A1AA]">{label}</div>
                  <select
                    value={cur}
                    onChange={(e) => setDefaultWeekWorkMode(dow, e.target.value as WorkMode)}
                    className="w-full rounded-lg border border-white/[0.1] bg-[#141418] px-1 py-1.5 text-[11px] font-medium text-[#F4F4F5] outline-none"
                  >
                    <option value="office" className="bg-[#0A1222]">Office</option>
                    <option value="wfh" className="bg-[#0A1222]">WFH</option>
                    <option value="leave" className="bg-[#0A1222]">Leave</option>
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
