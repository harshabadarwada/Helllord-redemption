import React, { useMemo, useState } from 'react';
import { AlertTriangle, Footprints, Plus, Trash2, TrendingUp } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { formatReadableDate, toDateKey } from '../../utils/dates';
import { computeNextRunTarget, formatPace } from '../../utils/rpg';
import { ProgressBar } from '../ui/ProgressBar';

export const RunTrackerCard: React.FC = () => {
  const { state, getAccentColor, addRun, deleteRun, updateSettings, notify } = useAppStore();
  const accent = getAccentColor('personal');
  const runs = state.personal.runs || [];
  const increment = state.settings.runIncrementKm || 0.2;

  const stats = useMemo(() => computeNextRunTarget(runs, increment), [runs, increment]);

  const [distance, setDistance] = useState(String(stats.nextTargetKm));
  const [duration, setDuration] = useState('');
  const [date, setDate] = useState(toDateKey());
  const [notes, setNotes] = useState('');
  const [lastVerdict, setLastVerdict] = useState<{
    lower: boolean;
    headline: string;
    message: string;
    suggestion: string;
  } | null>(null);

  React.useEffect(() => {
    setDistance(String(stats.nextTargetKm));
  }, [stats.nextTargetKm]);

  const enteredKm = Number(distance);
  const isBelowFloor = Boolean(stats.lastRun && enteredKm > 0 && enteredKm < stats.lastRun.distanceKm);
  const isBeatTarget = Boolean(enteredKm >= stats.nextTargetKm && enteredKm > 0);
  const livePace =
    enteredKm > 0 && Number(duration) > 0 ? Number(duration) / enteredKm : null;

  const handleLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enteredKm || enteredKm <= 0) return;
    addRun({
      date,
      distanceKm: Math.round(enteredKm * 100) / 100,
      durationMinutes: duration ? Number(duration) : undefined,
      notes: notes.trim() || undefined,
    });
    const xpGain = Math.round(25 + enteredKm * 15);
    const nextGoal = Math.round((Math.max(enteredKm, stats.lastRun?.distanceKm ?? enteredKm) + increment) * 100) / 100;
    if (isBelowFloor && stats.lastRun) {
      setLastVerdict({
        lower: true,
        headline: `RECOVERY RUN (${enteredKm} km vs ${stats.lastRun.distanceKm} km floor)`,
        message: 'Showing up still beats zero! You stayed in motion today — no shame in a lighter day.',
        suggestion: `Next run: start 20% slower for the first 3 minutes, hydrate early, and reclaim ${stats.lastRun.distanceKm}–${nextGoal} km.`,
      });
      notify(`[ SYSTEM ] +${xpGain} XP · Recovery run logged`);
    } else if (isBeatTarget) {
      setLastVerdict({
        lower: false,
        headline: `NEW FLOOR UNLOCKED (${enteredKm} km)`,
        message: 'Strong climb! You pushed past your target and gained permanent agility XP.',
        suggestion: `Next run target is now locked at ${nextGoal} km (+${increment} km — no decrease!).`,
      });
      notify(`[ SYSTEM ] +${xpGain} XP · Target beaten! Next: ${nextGoal} km`);
    } else {
      setLastVerdict({
        lower: false,
        headline: `SOLID RUN (${enteredKm} km)`,
        message: 'Floor respected and endurance banked.',
        suggestion: `Push just +${increment} km next time to hit ${nextGoal} km.`,
      });
      notify(`[ SYSTEM ] +${xpGain} XP · Run logged`);
    }
    setDuration('');
    setNotes('');
  };

  // Progression SVG chart (oldest → newest)
  const chartPoints = useMemo(() => [...stats.recentSorted].reverse().slice(-14), [stats.recentSorted]);
  const maxKm = Math.max(stats.nextTargetKm, ...chartPoints.map((r) => r.distanceKm), 2);
  const W = 520;
  const H = 128;
  const padX = 16;
  const padT = 16;
  const padB = 22;
  const plotW = W - padX * 2;
  const plotH = H - padT - padB;

  const coords = chartPoints.map((r, i) => ({
    x: chartPoints.length === 1 ? W / 2 : padX + (i / (chartPoints.length - 1)) * plotW,
    y: padT + (1 - r.distanceKm / maxKm) * plotH,
    r,
  }));

  const targetY = padT + (1 - stats.nextTargetKm / maxKm) * plotH;
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  return (
    <section className="sys-panel space-y-5 rounded-2xl p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase" style={{ color: accent }}>
            <Footprints className="h-3.5 w-3.5" />
            Running · No-Decrease Protocol
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
            <span className="sys-glow tabular text-[28px] leading-none font-bold tracking-[-0.03em] text-[#F4F4F5]">
              {stats.nextTargetKm} km
            </span>
            <span className="text-[12px] text-[#A1A1AA]">
              {stats.lastRun
                ? `Next target (+${increment} km from ${stats.lastRun.distanceKm} km)`
                : 'Starting target — log your first run'}
            </span>
          </div>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#141418] px-3 py-1.5 text-[11.5px] text-[#A1A1AA]">
          <span>Step</span>
          <select
            value={increment}
            onChange={(e) => updateSettings({ runIncrementKm: Number(e.target.value) })}
            className="tabular bg-transparent font-semibold text-[#F4F4F5] outline-none"
          >
            {[0.1, 0.2, 0.25, 0.5, 1.0].map((val) => (
              <option key={val} value={val} className="bg-[#0A1222]">
                +{val} km
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/[0.07] bg-[#141418] px-3.5 py-2.5">
          <div className="text-[10.5px] text-[#71717A] uppercase">Last run</div>
          <div className="tabular mt-0.5 text-[16px] font-semibold text-[#F4F4F5]">
            {stats.lastRun ? `${stats.lastRun.distanceKm} km` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-[#141418] px-3.5 py-2.5">
          <div className="text-[10.5px] text-[#71717A] uppercase">Best (PR)</div>
          <div className="tabular mt-0.5 text-[16px] font-semibold" style={{ color: accent }}>
            {stats.bestRun ? `${stats.bestRun.distanceKm} km` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-[#141418] px-3.5 py-2.5">
          <div className="text-[10.5px] text-[#71717A] uppercase">Total km</div>
          <div className="tabular mt-0.5 text-[16px] font-semibold text-[#F4F4F5]">
            {stats.totalKm} km
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-[#141418] px-3.5 py-2.5">
          <div className="text-[10.5px] text-[#71717A] uppercase">Avg pace</div>
          <div className="tabular mt-0.5 text-[16px] font-semibold text-[#F4F4F5]">
            {formatPace(stats.avgPaceMinPerKm)}
          </div>
        </div>
      </div>

      {/* Progression Chart with Glowing Next-Target Line */}
      <div className="rounded-xl border border-white/[0.06] bg-[#101013] p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[128px] w-full">
          {/* Next Target dashed line */}
          <line
            x1={padX}
            y1={targetY}
            x2={W - padX}
            y2={targetY}
            stroke={accent}
            strokeOpacity="0.55"
            strokeDasharray="5 5"
            strokeWidth="1.2"
          />
          <text
            x={W - padX}
            y={Math.max(11, targetY - 5)}
            textAnchor="end"
            fill={accent}
            fontSize="10"
            fontWeight="600"
          >
            TARGET {stats.nextTargetKm} km
          </text>

          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke={accent}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-stroke-draw"
            />
          )}

          {coords.map((c) => (
            <g key={c.r.id}>
              <circle cx={c.x} cy={c.y} r="4.5" fill={accent} stroke="#0A1222" strokeWidth="2" />
              <text x={c.x} y={H - 5} textAnchor="middle" fill="#71717A" fontSize="9.5">
                {c.r.date.slice(5)}
              </text>
            </g>
          ))}

          {coords.length === 0 && (
            <text x={W / 2} y={H / 2 + 12} textAnchor="middle" fill="#52525B" fontSize="11.5">
              Log your first run (e.g. 1.0 km) — your next target automatically climbs to {1 + increment} km
            </text>
          )}
        </svg>
      </div>

      {/* Fast Run Logger */}
      <form onSubmit={handleLog} className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div>
            <label className="field-label">Distance (km)</label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              inputMode="decimal"
              required
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              className="field tabular font-semibold"
            />
          </div>
          <div>
            <label className="field-label">Time (min)</label>
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              placeholder="e.g. 7.5"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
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
          <div className="flex items-end">
            <button type="submit" className="btn-primary w-full py-[11px]">
              <Plus className="h-4 w-4" />
              Log Run
            </button>
          </div>
        </div>

        {/* Live happy-path feedback */}
        {isBelowFloor ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#D47B7B]/35 bg-[#D47B7B]/12 px-3 py-2 text-[12px] text-[#E49595]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              Below your {stats.lastRun!.distanceKm} km floor. Hit at least{' '}
              <strong>{stats.nextTargetKm} km</strong> to keep climbing!
            </span>
          </div>
        ) : isBeatTarget ? (
          <div
            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12px]"
            style={{
              borderColor: 'rgba(56,189,248,0.32)',
              backgroundColor: 'rgba(56,189,248,0.1)',
              color: '#EAF6FF',
            }}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <TrendingUp className="h-3.5 w-3.5" style={{ color: accent }} />
              Level up pace! Next run target becomes{' '}
              {Math.round((enteredKm + increment) * 100) / 100} km
            </span>
            {livePace && <span className="tabular opacity-80">{formatPace(livePace)}</span>}
          </div>
        ) : null}

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional note (terrain, weather, how lungs felt)..."
          className="field text-[13px]"
        />
      </form>

      {/* Persistent post-log System Coach motivation & suggestion */}
      {lastVerdict && (
        <div
          className="space-y-1.5 rounded-xl border p-4"
          style={{
            borderColor: lastVerdict.lower ? 'rgba(212,123,123,0.4)' : accent,
            backgroundColor: lastVerdict.lower ? 'rgba(212,123,123,0.1)' : 'rgba(56,189,248,0.1)',
          }}
        >
          <div
            className="text-[10.5px] font-bold tracking-[0.12em] uppercase"
            style={{ color: lastVerdict.lower ? '#E49595' : accent }}
          >
            [ SYSTEM COACH · {lastVerdict.headline} ]
          </div>
          <p className="text-[13.5px] font-medium text-[#F4F4F5]">{lastVerdict.message}</p>
          <p className="text-[12.5px] text-[#D4D4D8]">{lastVerdict.suggestion}</p>
        </div>
      )}

      {/* Recent Runs History */}
      {stats.recentSorted.length > 0 && (
        <div className="hairline-t space-y-1 pt-3">
          <div className="mb-2 text-[10.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            Run History
          </div>
          {stats.recentSorted.slice(0, 6).map((run, idx) => {
            const prevRun = stats.recentSorted[idx + 1];
            const delta = prevRun ? Math.round((run.distanceKm - prevRun.distanceKm) * 100) / 100 : null;
            return (
              <div
                key={run.id}
                className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-white/[0.03]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular text-[14px] font-semibold text-[#F4F4F5]">
                      {run.distanceKm} km
                    </span>
                    {delta !== null && (
                      <span
                        className={`tabular text-[11px] font-medium ${
                          delta >= 0 ? 'text-[#38BDF8]' : 'text-[#E49595]'
                        }`}
                      >
                        {delta >= 0 ? `+${delta}` : delta} km
                      </span>
                    )}
                    {run.durationMinutes && (
                      <span className="tabular text-[11.5px] text-[#71717A]">
                        {run.durationMinutes} min · {formatPace(run.durationMinutes / run.distanceKm)}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#71717A]">
                    {formatReadableDate(run.date)}
                    {run.notes ? ` · ${run.notes}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteRun(run.id)}
                  aria-label="Delete run"
                  className="p-1 text-[#52525B] hover:text-[#E49595]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiet progress floor hint */}
      {stats.lastRun && (
        <div className="space-y-1">
          <div className="flex justify-between text-[10.5px] text-[#71717A]">
            <span>Floor → Next Target</span>
            <span className="tabular">
              {stats.lastRun.distanceKm} km → {stats.nextTargetKm} km
            </span>
          </div>
          <ProgressBar
            value={Math.min(100, Math.round((stats.lastRun.distanceKm / stats.nextTargetKm) * 100))}
            color={accent}
            height={3}
          />
        </div>
      )}
    </section>
  );
};
