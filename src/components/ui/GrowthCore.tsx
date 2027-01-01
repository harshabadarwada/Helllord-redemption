import React from 'react';

interface GrowthCoreProps {
  level: number;
  stageIndex: number; // 0..4
  xpPercent: number;
  accent: string;
}

/**
 * Evolving visual core emblem ("baby growing" progression).
 * Gains orbiting rings, sharper geometry, and brighter mana aura as you level up from real actions.
 */
export const GrowthCore: React.FC<GrowthCoreProps> = ({ level, stageIndex, xpPercent, accent }) => {
  const r = 40;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.03, xpPercent / 100));

  return (
    <div className="relative flex h-[108px] w-[108px] shrink-0 items-center justify-center">
      {/* Ambient pulsing aura grows stronger with stageIndex */}
      <div
        className="animate-glow-breath pointer-events-none absolute inset-2 rounded-full blur-2xl"
        style={{
          backgroundColor: accent,
          opacity: 0.16 + stageIndex * 0.08,
        }}
      />

      <svg viewBox="0 0 112 112" className="relative h-[108px] w-[108px]" fill="none">
        {/* Outer orbit ring (appears smoothly as stage increases) */}
        <circle
          cx="56"
          cy="56"
          r="51"
          stroke={accent}
          strokeOpacity={0.2 + stageIndex * 0.09}
          strokeWidth="1"
          strokeDasharray={stageIndex >= 2 ? '12 10' : '4 14'}
          className="animate-orbit-slow"
          style={{ transformOrigin: '56px 56px' }}
        />

        {/* Secondary reverse orbit ring from stage 1+ */}
        {stageIndex >= 1 && (
          <circle
            cx="56"
            cy="56"
            r="46"
            stroke={accent}
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="60 40"
            className="animate-orbit-reverse"
            style={{ transformOrigin: '56px 56px' }}
          />
        )}

        {/* XP track */}
        <circle
          cx="56"
          cy="56"
          r={r}
          stroke="rgba(160,180,200,0.16)"
          strokeWidth="4"
        />

        {/* XP progress arc */}
        <circle
          cx="56"
          cy="56"
          r={r}
          stroke={accent}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 56 56)"
          style={{ transition: 'stroke-dashoffset 850ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />

        {/* Evolving inner crystal / seed shape */}
        {stageIndex === 0 && (
          <circle cx="56" cy="56" r="16" stroke={accent} strokeOpacity="0.6" strokeWidth="1.5" />
        )}
        {stageIndex === 1 && (
          <polygon
            points="56,36 74,56 56,76 38,56"
            stroke={accent}
            strokeWidth="1.5"
            fill={accent}
            fillOpacity="0.1"
          />
        )}
        {stageIndex >= 2 && (
          <>
            <polygon
              points="56,30 78,44 78,68 56,82 34,68 34,44"
              stroke={accent}
              strokeWidth="1.3"
              fill={accent}
              fillOpacity={0.08 + stageIndex * 0.03}
            />
            {stageIndex >= 3 && (
              <polygon
                points="56,36 72,56 56,76 40,56"
                stroke="#EAF6FF"
                strokeOpacity="0.7"
                strokeWidth="1"
              />
            )}
          </>
        )}
      </svg>

      {/* Center Level Readout */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[9px] font-semibold tracking-[0.14em] text-[#71717A] uppercase">
          LVL
        </span>
        <span className="sys-glow tabular -mt-0.5 text-[24px] leading-none font-bold text-[#F4F4F5]">
          {level}
        </span>
      </div>
    </div>
  );
};
