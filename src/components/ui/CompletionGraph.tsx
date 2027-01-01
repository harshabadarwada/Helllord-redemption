import React, { useMemo, useState } from 'react';
import type { SpaceData } from '../../types/models';
import { addDays, formatReadableDate, toDateKey } from '../../utils/dates';
import { buildCompletionSeries, type CompletionPoint } from '../../utils/metrics';
import { Segmented } from './Segmented';

type RangeKey = '7d' | '30d' | '90d' | 'year';
type MetricKey = 'combined' | 'tasks' | 'habits';

interface SingleProps {
  mode: 'single';
  title?: string;
  spaceData: SpaceData;
  accent: string;
  defaultRange?: RangeKey;
  defaultMetric?: MetricKey;
  showHeatmap?: boolean;
}

interface DualProps {
  mode: 'dual';
  title?: string;
  workData: SpaceData;
  personalData: SpaceData;
  workAccent: string;
  personalAccent: string;
  defaultRange?: RangeKey;
  showHeatmap?: boolean;
}

export type CompletionGraphProps = SingleProps | DualProps;

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX.toFixed(2)} ${prev.y.toFixed(2)}, ${midX.toFixed(2)} ${curr.y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
  }
  return d;
}

export const CompletionGraph: React.FC<CompletionGraphProps> = (props) => {
  const todayKey = toDateKey();
  const [range, setRange] = useState<RangeKey>(props.defaultRange ?? '30d');
  const [metric, setMetric] = useState<MetricKey>(
    props.mode === 'single' ? props.defaultMetric ?? 'combined' : 'combined'
  );
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const singleSeries = useMemo(
    () => (props.mode === 'single' ? buildCompletionSeries(props.spaceData, range, todayKey) : null),
    [props, range, todayKey]
  );

  const workSeries = useMemo(
    () => (props.mode === 'dual' ? buildCompletionSeries(props.workData, range, todayKey) : null),
    [props, range, todayKey]
  );

  const personalSeries = useMemo(
    () => (props.mode === 'dual' ? buildCompletionSeries(props.personalData, range, todayKey) : null),
    [props, range, todayKey]
  );

  const getVal = (p: CompletionPoint, m: MetricKey): number => {
    if (m === 'tasks') return p.tasksPct ?? 0;
    if (m === 'habits') return p.habitsPct ?? 0;
    return p.combinedPct ?? 0;
  };

  // SVG geometry
  const W = 680;
  const H = 176;
  const padL = 34;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const toCoords = (points: CompletionPoint[], m: MetricKey) => {
    const denom = Math.max(1, points.length - 1);
    return points.map((p, i) => ({
      x: padL + (i / denom) * plotW,
      y: padT + (1 - Math.min(100, Math.max(0, getVal(p, m))) / 100) * plotH,
    }));
  };

  const basePoints =
    props.mode === 'single' ? singleSeries!.points : workSeries!.points;
  const hasAnyData =
    props.mode === 'single'
      ? singleSeries!.hasAnyData
      : workSeries!.hasAnyData || personalSeries!.hasAnyData;

  const singleCoords = singleSeries ? toCoords(singleSeries.points, metric) : [];
  const workCoords = workSeries ? toCoords(workSeries.points, 'combined') : [];
  const personalCoords = personalSeries ? toCoords(personalSeries.points, 'combined') : [];

  const singleLine = buildSmoothPath(singleCoords);
  const singleArea =
    singleCoords.length > 1
      ? `${singleLine} L ${singleCoords[singleCoords.length - 1].x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${singleCoords[0].x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`
      : '';

  const workLine = buildSmoothPath(workCoords);
  const personalLine = buildSmoothPath(personalCoords);

  const activeIdx = hoverIdx !== null && hoverIdx < basePoints.length ? hoverIdx : null;

  // Compact 84-day (12 week) activity heatmap cells
  const heatmapDays = useMemo(() => {
    if (props.showHeatmap === false) return [];
    const total = 84;
    const result: Array<{ dateKey: string; done: number; ratio: number }> = [];
    for (let i = total - 1; i >= 0; i--) {
      const dKey = addDays(todayKey, -i);
      const countFor = (sd: SpaceData) => {
        const t = sd.tasks.filter((x) => x.date === dKey);
        const h = sd.habits.filter((x) => !x.archived);
        const done = t.filter((x) => x.completed).length + h.filter((x) => x.completedDates.includes(dKey)).length;
        const cap = t.length + h.length;
        return { done, cap };
      };
      if (props.mode === 'single') {
        const { done, cap } = countFor(props.spaceData);
        result.push({ dateKey: dKey, done, ratio: cap > 0 ? done / cap : 0 });
      } else {
        const w = countFor(props.workData);
        const p = countFor(props.personalData);
        const done = w.done + p.done;
        const cap = w.cap + p.cap;
        result.push({ dateKey: dKey, done, ratio: cap > 0 ? done / cap : 0 });
      }
    }
    return result;
  }, [props, todayKey]);

  const xTicks = useMemo(() => {
    const n = basePoints.length;
    if (n <= 7) return basePoints.map((p, i) => ({ i, label: formatReadableDate(p.dateKey, { weekday: 'short' }) }));
    const idxs = [0, Math.floor((n - 1) / 3), Math.floor(((n - 1) * 2) / 3), n - 1];
    return Array.from(new Set(idxs)).map((i) => ({
      i,
      label: formatReadableDate(basePoints[i].dateKey, { month: 'short', day: 'numeric' }),
    }));
  }, [basePoints]);

  const headlinePct =
    props.mode === 'single'
      ? metric === 'tasks'
        ? singleSeries!.avgTasksPct
        : metric === 'habits'
        ? singleSeries!.avgHabitsPct
        : singleSeries!.avgCombinedPct
      : null;

  const activeAccent = props.mode === 'single' ? props.accent : '#F4F4F5';
  const gradId = props.mode === 'single' ? `area-${props.accent.replace('#', '')}` : 'area-dual';

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const clamped = Math.min(plotW, Math.max(0, relX - padL));
    const idx = Math.round((clamped / plotW) * Math.max(1, basePoints.length - 1));
    setHoverIdx(idx);
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            {props.title || 'Completion Tracker'}
          </h2>
          {props.mode === 'single' ? (
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="tabular text-[26px] leading-none font-semibold tracking-[-0.03em] text-[#F4F4F5]">
                {headlinePct !== null ? `${headlinePct}%` : '—'}
              </span>
              <span className="tabular text-[12px] text-[#71717A]">
                {singleSeries!.totalCompleted > 0
                  ? `${singleSeries!.totalCompleted} completed · ${singleSeries!.totalLoggedDays} active day${singleSeries!.totalLoggedDays === 1 ? '' : 's'}`
                  : 'Log tasks or habits to plot progress'}
              </span>
            </div>
          ) : (
            <div className="mt-1.5 flex flex-wrap items-center gap-4 text-[12.5px]">
              <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: props.workAccent }} />
                Work{' '}
                <span className="tabular font-semibold text-[#F4F4F5]">
                  {workSeries!.avgCombinedPct !== null ? `${workSeries!.avgCombinedPct}%` : '—'}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: props.personalAccent }} />
                Personal{' '}
                <span className="tabular font-semibold text-[#F4F4F5]">
                  {personalSeries!.avgCombinedPct !== null ? `${personalSeries!.avgCombinedPct}%` : '—'}
                </span>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {props.mode === 'single' && (
            <Segmented
              options={[
                { value: 'combined', label: 'All' },
                { value: 'tasks', label: 'Tasks' },
                { value: 'habits', label: 'Habits' },
              ]}
              value={metric}
              onChange={(v) => setMetric(v as MetricKey)}
              size="sm"
            />
          )}
          <Segmented
            options={[
              { value: '7d', label: '7D' },
              { value: '30d', label: '30D' },
              { value: '90d', label: '90D' },
              { value: 'year', label: 'Year' },
            ]}
            value={range}
            onChange={(v) => {
              setRange(v as RangeKey);
              setHoverIdx(null);
            }}
            size="sm"
          />
        </div>
      </div>

      {/* Interactive Tooltip Readout Row (fixed height to prevent layout shift) */}
      <div className="mt-3 flex min-h-[20px] items-center justify-between text-[11.5px] text-[#71717A]">
        {activeIdx !== null ? (
          props.mode === 'single' ? (
            <div className="tabular flex flex-wrap items-center gap-2 text-[#D4D4D8]">
              <span className="font-medium text-[#F4F4F5]">
                {range === 'year'
                  ? `Week of ${formatReadableDate(singleSeries!.points[activeIdx].dateKey, { month: 'short', day: 'numeric' })}`
                  : formatReadableDate(singleSeries!.points[activeIdx].dateKey, { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <span>·</span>
              <span>{getVal(singleSeries!.points[activeIdx], metric)}%</span>
              <span>·</span>
              <span className="text-[#A1A1AA]">
                Tasks {singleSeries!.points[activeIdx].tasksDone}/{singleSeries!.points[activeIdx].tasksTotal}
              </span>
              <span className="text-[#A1A1AA]">
                Habits {singleSeries!.points[activeIdx].habitsDone}/{singleSeries!.points[activeIdx].habitsTotal}
              </span>
            </div>
          ) : (
            <div className="tabular flex flex-wrap items-center gap-2 text-[#D4D4D8]">
              <span className="font-medium text-[#F4F4F5]">
                {range === 'year'
                  ? `Week of ${formatReadableDate(workSeries!.points[activeIdx].dateKey, { month: 'short', day: 'numeric' })}`
                  : formatReadableDate(workSeries!.points[activeIdx].dateKey, { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <span>·</span>
              <span style={{ color: props.workAccent }}>
                Work {getVal(workSeries!.points[activeIdx], 'combined')}%
              </span>
              <span style={{ color: props.personalAccent }}>
                Personal {getVal(personalSeries!.points[activeIdx], 'combined')}%
              </span>
            </div>
          )
        ) : (
          <span>
            {hasAnyData
              ? 'Hover or drag across the graph to inspect any day'
              : 'Baseline is 0% — no completion history is invented'}
          </span>
        )}
      </div>

      {/* Minimal SVG Chart */}
      <div className="mt-2 w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[176px] w-full touch-none select-none overflow-visible"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={activeAccent} stopOpacity="0.18" />
              <stop offset="100%" stopColor={activeAccent} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal hairline gridlines */}
          {[0, 50, 100].map((pct) => {
            const y = padT + (1 - pct / 100) * plotH;
            return (
              <g key={pct}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.065)"
                  strokeWidth="1"
                  strokeDasharray={pct === 0 ? undefined : '3 4'}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#52525B"
                  fontSize="10"
                  className="tabular"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {/* Single mode area + line */}
          {props.mode === 'single' && (
            <>
              {hasAnyData && singleArea && (
                <path
                  key={`area-${range}-${metric}`}
                  d={singleArea}
                  fill={`url(#${gradId})`}
                  className="animate-area-in"
                />
              )}
              <path
                key={`line-${range}-${metric}`}
                d={singleLine}
                fill="none"
                stroke={hasAnyData ? props.accent : 'rgba(160,160,170,0.28)'}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-stroke-draw"
              />
            </>
          )}

          {/* Dual mode lines (Work vs Personal) */}
          {props.mode === 'dual' && (
            <>
              <path
                key={`work-${range}`}
                d={workLine}
                fill="none"
                stroke={hasAnyData ? props.workAccent : 'rgba(159,180,204,0.38)'}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-stroke-draw"
              />
              <path
                key={`pers-${range}`}
                d={personalLine}
                fill="none"
                stroke={hasAnyData ? props.personalAccent : 'rgba(169,188,169,0.38)'}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={hasAnyData ? undefined : '4 4'}
                className="animate-stroke-draw"
              />
            </>
          )}

          {/* Active hover cursor + dot(s) */}
          {activeIdx !== null && (
            <g>
              <line
                x1={
                  props.mode === 'single' ? singleCoords[activeIdx].x : workCoords[activeIdx].x
                }
                y1={padT}
                x2={
                  props.mode === 'single' ? singleCoords[activeIdx].x : workCoords[activeIdx].x
                }
                y2={padT + plotH}
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1"
              />
              {props.mode === 'single' ? (
                <circle
                  cx={singleCoords[activeIdx].x}
                  cy={singleCoords[activeIdx].y}
                  r="4"
                  fill={props.accent}
                  stroke="#111114"
                  strokeWidth="2"
                />
              ) : (
                <>
                  <circle
                    cx={workCoords[activeIdx].x}
                    cy={workCoords[activeIdx].y}
                    r="4"
                    fill={props.workAccent}
                    stroke="#111114"
                    strokeWidth="2"
                  />
                  <circle
                    cx={personalCoords[activeIdx].x}
                    cy={personalCoords[activeIdx].y}
                    r="4"
                    fill={props.personalAccent}
                    stroke="#111114"
                    strokeWidth="2"
                  />
                </>
              )}
            </g>
          )}

          {/* X-axis ticks */}
          {xTicks.map((t) => {
            const x = padL + (t.i / Math.max(1, basePoints.length - 1)) * plotW;
            return (
              <text
                key={t.i}
                x={x}
                y={H - 4}
                textAnchor={t.i === 0 ? 'start' : t.i === basePoints.length - 1 ? 'end' : 'middle'}
                fill="#52525B"
                fontSize="10"
              >
                {t.label}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Subtle 12-week completion density heatmap */}
      {props.showHeatmap !== false && (
        <div className="hairline-t mt-4 pt-4">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[#71717A]">
            <span>Last 12 weeks density</span>
            <span className="flex items-center gap-1">
              <span>Less</span>
              {[0, 0.25, 0.55, 0.9].map((lvl) => (
                <span
                  key={lvl}
                  className="h-2.5 w-2.5 rounded-[3px]"
                  style={{
                    backgroundColor:
                      lvl === 0
                        ? 'rgba(255,255,255,0.05)'
                        : activeAccent,
                    opacity: lvl === 0 ? 1 : lvl,
                  }}
                />
              ))}
              <span>More</span>
            </span>
          </div>
          <div className="grid grid-flow-col grid-rows-7 gap-1.5">
            {heatmapDays.map((cell, idx) => {
              const opacity =
                cell.done === 0
                  ? 1
                  : cell.ratio >= 0.8
                  ? 0.95
                  : cell.ratio >= 0.5
                  ? 0.6
                  : 0.32;
              return (
                <div
                  key={cell.dateKey}
                  title={`${cell.dateKey}: ${cell.done} completed`}
                  className="animate-heat-cell h-2.5 w-full rounded-[3px] transition sm:h-3"
                  style={{
                    backgroundColor: cell.done === 0 ? 'rgba(160,160,170,0.09)' : activeAccent,
                    opacity,
                    animationDelay: `${Math.min(idx * 5, 360)}ms`,
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
