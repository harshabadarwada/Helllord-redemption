import React, { useMemo, useState } from 'react';
import { BookOpen, Building2, CalendarOff, Download, Home, Search } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadFile } from '../../store/storage';
import {
  formatCurrency,
  formatReadableDate,
  getISOWeekKey,
  getMonthKey,
  getYearFromKey,
  toDateKey,
} from '../../utils/dates';
import { Segmented } from '../ui/Segmented';
import { EndOfDayCard } from '../daily/EndOfDayCard';

type SummaryRange = 'day' | 'week' | 'month' | 'year';

export const DiaryView: React.FC = () => {
  const { state, getAccentColor, getEffectiveWorkMode, notify } = useAppStore();
  const accent = getAccentColor('life');
  const currency = state.settings.currency;
  const unit = state.settings.weightUnit;
  const todayKey = toDateKey();
  const activeYear = state.settings.activeYear;

  const [range, setRange] = useState<SummaryRange>('month');
  const [query, setQuery] = useState('');

  // Collect every unique date across ALL modules so nothing ever gets missed in the personal diary
  const allDates = useMemo(() => {
    const set = new Set<string>([todayKey]);
    state.work.tasks.forEach((t) => set.add(t.date));
    state.personal.tasks.forEach((t) => set.add(t.date));
    state.work.events.forEach((e) => set.add(e.date));
    state.personal.events.forEach((e) => set.add(e.date));
    state.work.transactions.forEach((t) => set.add(t.date));
    state.personal.transactions.forEach((t) => set.add(t.date));
    state.work.growthLogs.forEach((l) => set.add(l.date));
    state.personal.growthLogs.forEach((l) => set.add(l.date));
    state.personal.workouts.forEach((w) => set.add(w.date));
    (state.personal.runs || []).forEach((r) => set.add(r.date));
    state.personal.bodyLogs.forEach((b) => set.add(b.date));
    state.work.habits.forEach((h) => h.completedDates.forEach((d) => set.add(d)));
    state.personal.habits.forEach((h) => h.completedDates.forEach((d) => set.add(d)));
    Object.keys(state.workModeLogs || {}).forEach((d) => set.add(d));
    Object.keys(state.endOfDayLogs || {}).forEach((d) => set.add(d));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state, todayKey]);

  const inRange = (dKey: string) => {
    if (range === 'day') return dKey === todayKey;
    if (range === 'week') return getISOWeekKey(dKey) === getISOWeekKey(todayKey);
    if (range === 'month') return getMonthKey(dKey) === getMonthKey(todayKey);
    return getYearFromKey(dKey) === activeYear;
  };

  const dayEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDates
      .filter(inRange)
      .map((date) => {
        const workMode = getEffectiveWorkMode(date);
        const eod = state.endOfDayLogs[date];
        const tasksDone = [
          ...state.work.tasks.filter((t) => t.date === date && t.completed),
          ...state.personal.tasks.filter((t) => t.date === date && t.completed),
        ];
        const habitsDone = [
          ...state.work.habits.filter((h) => h.completedDates.includes(date)).map((h) => h.name),
          ...state.personal.habits.filter((h) => h.completedDates.includes(date)).map((h) => h.name),
        ];
        const runs = (state.personal.runs || []).filter((r) => r.date === date);
        const workouts = state.personal.workouts.filter((w) => w.date === date);
        const logs = [
          ...state.work.growthLogs.filter((l) => l.date === date),
          ...state.personal.growthLogs.filter((l) => l.date === date),
        ];
        const txs = [
          ...state.work.transactions.filter((t) => t.date === date),
          ...state.personal.transactions.filter((t) => t.date === date),
        ];
        const spent = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
        const received = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
        const body = state.personal.bodyLogs.find((b) => b.date === date);

        const searchable = [
          date,
          workMode || '',
          ...(eod?.things || []),
          eod?.note || '',
          ...tasksDone.map((t) => t.title),
          ...habitsDone,
          ...logs.map((l) => `${l.tag} ${l.title} ${l.notes || ''}`),
          ...workouts.map((w) => w.title),
          ...txs.map((t) => `${t.category} ${t.note || ''}`),
        ]
          .join(' ')
          .toLowerCase();

        const hasAnything =
          Boolean(eod) ||
          tasksDone.length > 0 ||
          habitsDone.length > 0 ||
          runs.length > 0 ||
          workouts.length > 0 ||
          logs.length > 0 ||
          txs.length > 0 ||
          Boolean(body);

        return {
          date,
          workMode,
          eod,
          tasksDone,
          habitsDone,
          runs,
          workouts,
          logs,
          txs,
          spent,
          received,
          body,
          hasAnything,
          matches: !q || searchable.includes(q),
        };
      })
      .filter((d) => d.matches && (d.hasAnything || d.date === todayKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDates, range, query, state, todayKey, activeYear, getEffectiveWorkMode]);

  // Summary report aggregates for selected period
  const summary = useMemo(() => {
    let tasks = 0;
    let habits = 0;
    let km = 0;
    let gymCount = 0;
    let gymVol = 0;
    let logCount = 0;
    let spent = 0;
    let received = 0;
    let sealedDays = 0;
    let office = 0;
    let wfh = 0;
    let leave = 0;

    for (const d of dayEntries) {
      tasks += d.tasksDone.length;
      habits += d.habitsDone.length;
      km += d.runs.reduce((s, r) => s + r.distanceKm, 0);
      gymCount += d.workouts.length;
      gymVol += d.workouts.reduce((s, w) => s + (w.totalVolume || 0), 0);
      logCount += d.logs.length;
      spent += d.spent;
      received += d.received;
      if (d.eod && d.eod.things.every((t) => t.trim().length > 0)) sealedDays += 1;
      if (d.workMode === 'office') office += 1;
      else if (d.workMode === 'wfh') wfh += 1;
      else if (d.workMode === 'leave') leave += 1;
    }

    return {
      tasks,
      habits,
      km: Math.round(km * 100) / 100,
      gymCount,
      gymVol: Math.round(gymVol),
      logCount,
      spent,
      received,
      net: received - spent,
      sealedDays,
      office,
      wfh,
      leave,
    };
  }, [dayEntries]);

  const exportDiaryMarkdown = () => {
    const out: string[] = [
      `# ${state.settings.appName || 'Redemption'} — Personal Diary (${range.toUpperCase()} Report)`,
      `Generated ${todayKey}`,
      '',
      '## Period Summary',
      `- Tasks completed: ${summary.tasks}`,
      `- Habit check-ins: ${summary.habits}`,
      `- Sealed End-of-Day logs: ${summary.sealedDays}`,
      `- Work mode (in visible entries): Office ${summary.office} · WFH ${summary.wfh} · Leave ${summary.leave}`,
      `- Running: ${summary.km} km`,
      `- Gym workouts: ${summary.gymCount} (${summary.gymVol} ${unit} volume)`,
      `- Skills / creative logs: ${summary.logCount}`,
      `- Money Received: ${formatCurrency(summary.received, currency)}`,
      `- Money Spent: ${formatCurrency(summary.spent, currency)}`,
      `- Net: ${formatCurrency(summary.net, currency)}`,
      '',
      '## Daily Timeline',
    ];

    for (const d of dayEntries) {
      out.push(`\n### ${d.date}${d.workMode ? ` (${d.workMode.toUpperCase()})` : ''}`);
      if (d.eod) {
        out.push('**3 Things Covered:**');
        d.eod.things.forEach((t, i) => {
          if (t) out.push(`${i + 1}. ${t}`);
        });
        if (d.eod.note) out.push(`> ${d.eod.note}`);
      }
      if (d.tasksDone.length > 0) out.push(`- Tasks: ${d.tasksDone.map((t) => t.title).join(', ')}`);
      if (d.habitsDone.length > 0) out.push(`- Habits: ${d.habitsDone.join(', ')}`);
      if (d.runs.length > 0) out.push(`- Runs: ${d.runs.map((r) => `${r.distanceKm} km`).join(', ')}`);
      if (d.workouts.length > 0) out.push(`- Gym: ${d.workouts.map((w) => w.title).join(', ')}`);
      if (d.logs.length > 0) out.push(`- Logs: ${d.logs.map((l) => `[${l.tag}] ${l.title}`).join(', ')}`);
      if (d.received > 0 || d.spent > 0) {
        out.push(`- Money: +${formatCurrency(d.received, currency)} / -${formatCurrency(d.spent, currency)}`);
      }
    }

    downloadFile(`redemption-diary-${range}-${todayKey}.md`, out.join('\n'), 'text/markdown;charset=utf-8');
    notify('Diary report exported (.md)');
  };

  return (
    <div className="animate-view space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[10.5px] font-bold tracking-[0.14em] uppercase" style={{ color: accent }}>
            <BookOpen className="h-3.5 w-3.5" />
            Personal Diary &amp; Summary Reports
          </div>
          <h1 className="sys-glow mt-1 text-[28px] font-bold tracking-[-0.03em] text-[#F4F4F5]">
            2027 Chronicle
          </h1>
          <p className="text-[13px] text-[#71717A]">
            Every action, office/WFH day, run, gym lift, skill hour, and rupee in one searchable journal.
          </p>
        </div>

        <button type="button" onClick={exportDiaryMarkdown} className="btn-primary self-start sm:self-auto">
          <Download className="h-4 w-4" />
          Export Diary (.md)
        </button>
      </header>

      {/* Filter & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          options={[
            { value: 'day', label: 'Today' },
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
            { value: 'year', label: `All ${activeYear}` },
          ]}
          value={range}
          onChange={(v) => setRange(v as SummaryRange)}
          size="sm"
        />

        <div className="relative w-full sm:w-[240px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search diary..."
            style={{ paddingLeft: 34 }}
            className="field py-2 text-[12.5px]"
          />
        </div>
      </div>

      {/* Period Summary Report */}
      <section className="sys-panel grid grid-cols-2 gap-4 rounded-2xl p-5 sm:grid-cols-4">
        <SumItem label="Tasks done" value={String(summary.tasks)} />
        <SumItem label="Habits checked" value={String(summary.habits)} />
        <SumItem label="Days sealed (3/3)" value={String(summary.sealedDays)} accent={accent} />
        <SumItem
          label="Office · WFH · Leave"
          value={`${summary.office} · ${summary.wfh} · ${summary.leave}`}
        />
        <SumItem label="Running distance" value={`${summary.km} km`} accent={accent} />
        <SumItem label="Gym sessions" value={`${summary.gymCount} (${summary.gymVol}${unit})`} />
        <SumItem label="Money Received" value={formatCurrency(summary.received, currency)} accent={accent} />
        <SumItem label="Money Spent" value={formatCurrency(summary.spent, currency)} />
      </section>

      {/* Today's 3-Things Closure Editor right inside the Diary */}
      <EndOfDayCard dateKey={todayKey} />

      {/* Chronological Timeline */}
      <section className="space-y-3">
        <h2 className="text-[11px] font-bold tracking-[0.1em] text-[#71717A] uppercase">
          Daily Entries ({dayEntries.length})
        </h2>

        <div className="space-y-3">
          {dayEntries.map((d) => {
            const ModeIcon =
              d.workMode === 'office' ? Building2 : d.workMode === 'wfh' ? Home : CalendarOff;
            return (
              <article
                key={d.date}
                className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111114] p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="tabular text-[15px] font-bold text-[#F4F4F5]">
                      {formatReadableDate(d.date, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    {d.workMode && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10.5px] font-semibold uppercase text-[#D4D4D8]">
                        <ModeIcon className="h-3 w-3" style={{ color: accent }} />
                        {d.workMode}
                      </span>
                    )}
                  </div>

                  {(d.received > 0 || d.spent > 0) && (
                    <div className="tabular flex items-center gap-2 text-[12px]">
                      {d.received > 0 && (
                        <span style={{ color: accent }}>+{formatCurrency(d.received, currency)}</span>
                      )}
                      {d.spent > 0 && (
                        <span className="text-[#A1A1AA]">−{formatCurrency(d.spent, currency)}</span>
                      )}
                    </div>
                  )}
                </div>

                {/* 3 Things Covered */}
                {d.eod && d.eod.things.some((t) => t.trim()) && (
                  <div className="rounded-xl border border-white/[0.06] bg-[#141418] p-3 space-y-1.5">
                    <div className="text-[10px] font-bold tracking-[0.1em] uppercase" style={{ color: accent }}>
                      3 Things Covered
                    </div>
                    <ol className="list-decimal space-y-0.5 pl-4 text-[13px] text-[#E4E4E7]">
                      {d.eod.things.filter(Boolean).map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                    {d.eod.note && (
                      <p className="pt-1 text-[12px] italic text-[#A1A1AA]">“{d.eod.note}”</p>
                    )}
                  </div>
                )}

                {/* Logged action chips */}
                <div className="flex flex-wrap gap-1.5 text-[11.5px]">
                  {d.tasksDone.map((t) => (
                    <span key={t.id} className="rounded-full border border-white/[0.08] bg-[#141418] px-2.5 py-0.5 text-[#D4D4D8]">
                      ✓ {t.title}
                    </span>
                  ))}
                  {d.habitsDone.map((h) => (
                    <span
                      key={h}
                      className="rounded-full px-2.5 py-0.5 font-medium text-[#030712]"
                      style={{ backgroundColor: accent }}
                    >
                      {h}
                    </span>
                  ))}
                  {d.runs.map((r) => (
                    <span key={r.id} className="tabular rounded-full border border-white/15 px-2.5 py-0.5 font-medium text-[#F4F4F5]">
                      Run {r.distanceKm} km
                    </span>
                  ))}
                  {d.workouts.map((w) => (
                    <span key={w.id} className="tabular rounded-full border border-white/15 px-2.5 py-0.5 font-medium text-[#F4F4F5]">
                      {w.title}
                      {w.totalVolume ? ` (${w.totalVolume}${unit})` : ''}
                    </span>
                  ))}
                  {d.logs.map((l) => (
                    <span key={l.id} className="rounded-full border border-white/[0.08] bg-[#141418] px-2.5 py-0.5 text-[#D4D4D8]">
                      {l.tag}: {l.title}
                    </span>
                  ))}
                </div>

                {!d.hasAnything && (
                  <p className="text-[12px] text-[#71717A]">
                    No entries logged yet on this day — seal your 3 things covered above to start your diary.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};

const SumItem: React.FC<{ label: string; value: string; accent?: string }> = ({ label, value, accent }) => (
  <div>
    <div className="text-[10.5px] text-[#71717A] uppercase">{label}</div>
    <div className="tabular mt-0.5 text-[16px] font-bold" style={{ color: accent || 'var(--text)' }}>
      {value}
    </div>
  </div>
);
