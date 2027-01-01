import React from 'react';

export type CoreMomentum = 'ascending' | 'neutral' | 'penalty';

interface GrowthCoreProps {
  level: number;
  stageIndex: number; // 0..4
  xpPercent: number;
  accent: string;
  momentum?: CoreMomentum;
  scaleFactor?: number; // e.g. 0.88 on fail, 1.0 neutral, 1.08-1.15 on streak/win
}

/**
 * Evolving visual core emblem ("baby growing" progression).
 * Dynamically SCALES UP when you execute & win days, and SHRINKS/DIMS on missed/failed days.
 */
export const GrowthCore: React.FC<GrowthCoreProps> = ({
  level,
  stageIndex,
  xpPercent,
  accent,
  momentum = 'neutral',
  scaleFactor = 1,
}) => {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.03, xpPercent / 100));

  const coreColor = momentum === 'penalty' ? '#E49595' : accent;
  const clampedScale = Math.min(1.16, Math.max(0.84, scaleFactor));

  return (
    <div className="relative flex h-[112px] w-[112px] shrink-0 items-center justify-center">
      {/* Breathing halo scales with momentum */}
      <div
        className="animate-glow-breath pointer-events-none absolute inset-1 rounded-full blur-2xl transition-all duration-700"
        style={{
          backgroundColor: coreColor,
          opacity: momentum === 'penalty' ? 0.14 : 0.18 + stageIndex * 0.08,
          transform: `scale(${clampedScale})`,
        }}
      />

      <div
        className="relative flex h-[112px] w-[112px] items-center justify-center transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `scale(${clampedScale})` }}
      >
        <svg viewBox="0 0 112 112" className="h-[112px] w-[112px]" fill="none">
          {/* Outer orbit ring */}
          <circle
            cx="56"
            cy="56"
            r="51"
            stroke={coreColor}
            strokeOpacity={momentum === 'penalty' ? 0.25 : 0.24 + stageIndex * 0.08}
            strokeWidth="1"
            strokeDasharray={momentum === 'penalty' ? '4 10' : stageIndex >= 2 ? '12 10' : '5 13'}
            className="animate-orbit-slow"
            style={{ transformOrigin: '56px 56px' }}
          />

          {/* Secondary reverse orbit ring */}
          {(stageIndex >= 1 || momentum === 'ascending') && (
            <circle
              cx="56"
              cy="56"
              r="46"
              stroke={coreColor}
              strokeOpacity="0.32"
              strokeWidth="1"
              strokeDasharray="60 40"
              className="animate-orbit-reverse"
              style={{ transformOrigin: '56px 56px' }}
            />
          )}

          {/* XP track */}
          <circle cx="56" cy="56" r={r} stroke="rgba(160,180,200,0.16)" strokeWidth="4" />

          {/* XP progress arc */}
          <circle
            cx="56"
            cy="56"
            r={r}
            stroke={coreColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            transform="rotate(-90 56 56)"
            style={{ transition: 'stroke-dashoffset 850ms cubic-bezier(0.22, 1, 0.36, 1)' }}
          />

          {/* Inner crystal geometry */}
          {stageIndex === 0 && (
            <circle cx="56" cy="56" r="24" stroke={coreColor} strokeOpacity="0.45" strokeWidth="1.2" />
          )}
          {stageIndex === 1 && (
            <polygon
              points="56,31 81,56 56,81 31,56"
              stroke={coreColor}
              strokeWidth="1.4"
              fill={coreColor}
              fillOpacity="0.08"
            />
          )}
          {stageIndex >= 2 && (
            <>
              <polygon
                points="56,28 80,42 80,70 56,84 32,70 32,42"
                stroke={coreColor}
                strokeWidth="1.3"
                fill={coreColor}
                fillOpacity={0.08 + stageIndex * 0.03}
              />
              {stageIndex >= 3 && (
                <polygon
                  points="56,34 74,56 56,78 38,56"
                  stroke="#EAF6FF"
                  strokeOpacity="0.65"
                  strokeWidth="1"
                />
              )}
            </>
          )}
        </svg>

        {/* Clean non-overlapping Level readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <span
            className="text-[8.5px] font-bold tracking-[0.18em] uppercase"
            style={{ color: coreColor }}
          >
            LVL
          </span>
          <span className="sys-glow tabular text-[22px] leading-none font-bold text-[#F4F4F5]">
            {level}
          </span>
          {momentum !== 'neutral' && (
            <span
              className="text-[7.5px] font-bold tracking-[0.1em] uppercase"
              style={{ color: coreColor }}
            >
              {momentum === 'ascending' ? '▲ UP' : '▼ LOW'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
