import type { SeasonId, SeasonMode } from '../types/models';

export interface SeasonPalette {
  id: SeasonId;
  label: string;
  months: string;
  accent: string;
  workAccent: string;
  glowSoft: string;
  badgeBg: string;
  description: string;
}

export const SEASONS: Record<SeasonId, SeasonPalette> = {
  winter: {
    id: 'winter',
    label: 'Winter',
    months: 'Dec – Feb',
    accent: '#38BDF8',      // Frost System Cyan
    workAccent: '#60A5FA',  // Ice Cobalt
    glowSoft: 'rgba(56, 189, 248, 0.16)',
    badgeBg: 'rgba(56, 189, 248, 0.12)',
    description: 'Frost cyan awakening',
  },
  spring: {
    id: 'spring',
    label: 'Spring',
    months: 'Mar – May',
    accent: '#34D399',      // Emerald Jade
    workAccent: '#6EE7B7',  // Mint Pulse
    glowSoft: 'rgba(52, 211, 153, 0.15)',
    badgeBg: 'rgba(52, 211, 153, 0.12)',
    description: 'Emerald growth surge',
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    months: 'Jun – Aug',
    accent: '#FBBF24',      // Solar Amber
    workAccent: '#F59E0B',  // Electric Gold
    glowSoft: 'rgba(251, 191, 36, 0.15)',
    badgeBg: 'rgba(251, 191, 36, 0.12)',
    description: 'Solar amber peak',
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    months: 'Sep – Nov',
    accent: '#FB7185',      // Crimson Maple
    workAccent: '#F97316',  // Warm Ember
    glowSoft: 'rgba(251, 113, 133, 0.15)',
    badgeBg: 'rgba(251, 113, 133, 0.12)',
    description: 'Crimson endgame edge',
  },
};

export function resolveSeasonId(mode: SeasonMode = 'auto', date: Date = new Date()): SeasonId {
  if (mode !== 'auto') return mode;
  const m = date.getMonth(); // 0=Jan..11=Dec
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

export function getSeasonPalette(mode: SeasonMode = 'auto', date: Date = new Date()): SeasonPalette {
  return SEASONS[resolveSeasonId(mode, date)];
}
