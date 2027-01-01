import React, { useMemo, useState } from 'react';
import type { Transaction } from '../../types/models';
import { formatCurrency, getMonthKey } from '../../utils/dates';

interface MoneyFlowGraphProps {
  transactions: Transaction[];
  year: number;
  currency: string;
  receivedColor: string;
  spentColor?: string;
  title?: string;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MoneyFlowGraph: React.FC<MoneyFlowGraphProps> = ({
  transactions,
  year,
  currency,
  receivedColor,
  spentColor = '#52525B',
  title = 'Money Flow · Received vs Spent',
}) => {
  const [hoverMonth, setHoverMonth] = useState<number | null>(null);

  const buckets = useMemo(() => {
    const rows = Array.from({ length: 12 }, (_, idx) => {
      const key = `${year}-${String(idx + 1).padStart(2, '0')}`;
      return { monthIndex: idx, label: MONTH_SHORT[idx], key, received: 0, spent: 0 };
    });

    for (const tx of transactions) {
      const mk = getMonthKey(tx.date);
      const match = rows.find((r) => r.key === mk);
      if (!match) continue;
      if (tx.type === 'income') match.received += tx.amount;
      else if (tx.type === 'expense') match.spent += tx.amount;
    }
    return rows;
  }, [transactions, year]);

  const maxVal = useMemo(() => {
    let m = 0;
    for (const b of buckets) {
      if (b.received > m) m = b.received;
      if (b.spent > m) m = b.spent;
    }
    return m;
  }, [buckets]);

  const hasData = maxVal > 0;
  const activeBucket = hoverMonth !== null ? buckets[hoverMonth] : null;

  const W = 680;
  const H = 162;
  const padL = 8;
  const padR = 8;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const colW = plotW / 12;
  const barW = Math.max(8, colW * 0.28);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[11.5px] font-medium tracking-[0.08em] text-[#71717A] uppercase">
            {title}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-[12px]">
            <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: receivedColor }} />
              Received
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#A1A1AA]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: spentColor }} />
              Spent
            </span>
          </div>
        </div>

        <div className="tabular min-h-[20px] text-[12px] text-[#71717A]">
          {activeBucket ? (
            <span className="flex flex-wrap items-center gap-2 text-[#D4D4D8]">
              <span className="font-medium text-[#F4F4F5]">
                {activeBucket.label} {year}
              </span>
              <span style={{ color: receivedColor }}>
                +{formatCurrency(activeBucket.received, currency)}
              </span>
              <span className="text-[#A1A1AA]">
                −{formatCurrency(activeBucket.spent, currency)}
              </span>
            </span>
          ) : hasData ? (
            <span>Hover or tap any month</span>
          ) : (
            <span>{year} · No entries yet</span>
          )}
        </div>
      </div>

      <div className="mt-3 w-full">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[162px] w-full select-none overflow-visible">
          {/* Baseline & mid hairline */}
          <line
            x1={padL}
            y1={padT + plotH * 0.5}
            x2={W - padR}
            y2={padT + plotH * 0.5}
            stroke="rgba(255,255,255,0.05)"
            strokeDasharray="3 4"
          />
          <line
            x1={padL}
            y1={padT + plotH}
            x2={W - padR}
            y2={padT + plotH}
            stroke="rgba(255,255,255,0.1)"
          />

          {buckets.map((b, i) => {
            const centerX = padL + i * colW + colW / 2;
            const recH = hasData ? (b.received / maxVal) * plotH : 0;
            const spH = hasData ? (b.spent / maxVal) * plotH : 0;
            const isHover = hoverMonth === i;

            return (
              <g
                key={b.key}
                onMouseEnter={() => setHoverMonth(i)}
                onMouseLeave={() => setHoverMonth(null)}
                onClick={() => setHoverMonth(hoverMonth === i ? null : i)}
                className="cursor-pointer"
              >
                <rect
                  x={padL + i * colW}
                  y={padT}
                  width={colW}
                  height={plotH + 22}
                  fill={isHover ? 'rgba(255,255,255,0.03)' : 'transparent'}
                  rx="6"
                />
                {/* Received bar */}
                <rect
                  x={centerX - barW - 1.5}
                  y={padT + plotH - Math.max(recH, hasData && b.received > 0 ? 3 : 0)}
                  width={barW}
                  height={Math.max(recH, hasData && b.received > 0 ? 3 : 0)}
                  rx="3"
                  fill={receivedColor}
                  opacity={hoverMonth === null || isHover ? 0.95 : 0.45}
                  className="animate-bar-grow transition-all duration-300"
                  style={{ animationDelay: `${i * 35}ms` }}
                />
                {/* Spent bar */}
                <rect
                  x={centerX + 1.5}
                  y={padT + plotH - Math.max(spH, hasData && b.spent > 0 ? 3 : 0)}
                  width={barW}
                  height={Math.max(spH, hasData && b.spent > 0 ? 3 : 0)}
                  rx="3"
                  fill={spentColor}
                  opacity={hoverMonth === null || isHover ? 0.9 : 0.4}
                  className="animate-bar-grow transition-all duration-300"
                  style={{ animationDelay: `${i * 35 + 25}ms` }}
                />
                <text
                  x={centerX}
                  y={H - 6}
                  textAnchor="middle"
                  fill={isHover ? '#F4F4F5' : '#52525B'}
                  fontSize="10.5"
                >
                  {b.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
};
