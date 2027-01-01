import React from 'react';

/**
 * Subtle, anime-inspired minimalist eclipse/orbital backdrop.
 * Calm, geometric, pointer-events-none, adapts softly to every theme.
 */
export const AmbientCanvas: React.FC<{ accent: string }> = ({ accent }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
  >
    {/* Drifting orbital rings top-right */}
    <svg
      viewBox="0 0 600 600"
      className="animate-orbit-slow absolute -top-44 -right-40 h-[520px] w-[520px] opacity-[0.075] sm:h-[620px] sm:w-[620px]"
      fill="none"
    >
      <circle cx="300" cy="300" r="210" stroke="currentColor" strokeWidth="1" strokeDasharray="18 22" />
      <circle cx="300" cy="300" r="158" stroke={accent} strokeWidth="1.2" strokeDasharray="240 90 40 120" />
      <circle cx="300" cy="90" r="3" fill={accent} />
      <circle cx="458" cy="300" r="2" fill="currentColor" />
    </svg>

    <svg
      viewBox="0 0 400 400"
      className="animate-orbit-reverse absolute -top-20 -right-16 h-[320px] w-[320px] opacity-[0.055] sm:h-[400px] sm:w-[400px]"
      fill="none"
    >
      <circle cx="200" cy="200" r="118" stroke="currentColor" strokeWidth="0.9" strokeDasharray="6 18" />
      <circle cx="200" cy="200" r="76" stroke={accent} strokeWidth="1" strokeDasharray="120 140" />
    </svg>

    {/* Subtle floating starlight specks */}
    <span
      className="animate-float-dust absolute top-[18%] right-[14%] h-1 w-1 rounded-full opacity-35"
      style={{ backgroundColor: accent, animationDelay: '0s' }}
    />
    <span
      className="animate-float-dust absolute top-[34%] right-[26%] h-1.5 w-1.5 rounded-full opacity-20"
      style={{ backgroundColor: 'currentColor', animationDelay: '1.8s' }}
    />
    <span
      className="animate-float-dust absolute top-[62%] left-[22%] h-1 w-1 rounded-full opacity-25"
      style={{ backgroundColor: accent, animationDelay: '3.1s' }}
    />
    <span
      className="animate-float-dust absolute bottom-[22%] right-[18%] h-1 w-1 rounded-full opacity-20"
      style={{ backgroundColor: 'currentColor', animationDelay: '4.4s' }}
    />
  </div>
);
