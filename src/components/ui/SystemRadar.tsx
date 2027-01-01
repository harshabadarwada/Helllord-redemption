import React from 'react';

interface RadarAttr {
  key: string;
  label: string;
  value: number; // 0..100
  raw: string;
}

interface SystemRadarProps {
  attributes: RadarAttr[];
  accent: string;
}

export const SystemRadar: React.FC<SystemRadarProps> = ({ attributes, accent }) => {
  const cx = 110;
  const cy = 104;
  const maxR = 72;
  const n = attributes.length;

  const angleFor = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const point = (i: number, pct: number) => {
    const rad = angleFor(i);
    const rr = (pct / 100) * maxR;
    return { x: cx + Math.cos(rad) * rr, y: cy + Math.sin(rad) * rr };
  };

  const ringPoints = (pct: number) =>
    attributes
      .map((_, i) => {
        const p = point(i, pct);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  // Keep a tiny visible core polygon (min 8%) when user starts at 0 XP
  const dataPoints = attributes
    .map((a, i) => {
      const p = point(i, Math.max(8, a.value));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 220 208" className="mx-auto h-[200px] w-full max-w-[230px] select-none">
      {/* Concentric tactical hex rings */}
      {[25, 50, 75, 100].map((pct) => (
        <polygon
          key={pct}
          points={ringPoints(pct)}
          fill="none"
          stroke={pct === 100 ? 'rgba(148,184,218,0.28)' : 'rgba(148,184,218,0.12)'}
          strokeWidth="1"
        />
      ))}

      {/* Axis spokes */}
      {attributes.map((a, i) => {
        const outer = point(i, 100);
        return (
          <line
            key={a.key}
            x1={cx}
            y1={cy}
            x2={outer.x}
            y2={outer.y}
            stroke="rgba(148,184,218,0.14)"
            strokeWidth="1"
          />
        );
      })}

      {/* Stat polygon fill */}
      <polygon
        points={dataPoints}
        fill={accent}
        fillOpacity="0.22"
        stroke={accent}
        strokeWidth="2"
        strokeLinejoin="round"
        style={{ transition: 'all 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      />

      {/* Vertices + labels */}
      {attributes.map((a, i) => {
        const vp = point(i, Math.max(8, a.value));
        const lp = point(i, 122);
        return (
          <g key={a.key}>
            <circle cx={vp.x} cy={vp.y} r="3" fill={accent} />
            <text
              x={lp.x}
              y={lp.y + 3}
              textAnchor="middle"
              fill="var(--text-muted)"
              fontSize="10"
              fontWeight="600"
              letterSpacing="0.06em"
            >
              {a.key}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
