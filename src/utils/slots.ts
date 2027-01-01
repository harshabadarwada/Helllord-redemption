import type { DomainSpace, ResolvedSlot, SpaceData, WeeklySlot } from '../types/models';
import { parseDateKey } from './dates';

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTimeRange(startTime: string, endTime: string): string {
  if (!startTime && !endTime) return '';
  if (startTime && !endTime) return startTime;
  return `${startTime} – ${endTime}`;
}

export function formatDurationCompact(startTime: string, endTime: string): string {
  const diff = toMinutes(endTime) - toMinutes(startTime);
  if (diff <= 0) return '';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export const DAY_LABELS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_LABELS_TINY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function getOrderedDayIndexes(weekStartsOn: 0 | 1): number[] {
  return weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
}

export function formatDaysSummary(daysOfWeek: number[]): string {
  const set = new Set(daysOfWeek);
  if (set.size === 7) return 'Every day';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'Weekdays';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Weekends';
  return [1, 2, 3, 4, 5, 6, 0]
    .filter((d) => set.has(d))
    .map((d) => DAY_LABELS_SHORT[d])
    .join(', ');
}

/**
 * Expands recurring weekly slots for a specific date and applies any single-day override.
 * Flags overlapping slots so the user can spot and fix collisions immediately.
 */
export function resolveDaySlots(
  space: DomainSpace,
  data: Pick<SpaceData, 'weeklySlots' | 'slotOverrides'>,
  dateKey: string,
  includeSkipped = false
): ResolvedSlot[] {
  const dow = parseDateKey(dateKey).getDay();
  const overrideMap = new Map(
    data.slotOverrides.filter((o) => o.date === dateKey).map((o) => [o.slotId, o])
  );

  const resolved: ResolvedSlot[] = [];

  for (const slot of data.weeklySlots) {
    if (!slot.enabled) continue;
    if (!slot.daysOfWeek.includes(dow)) continue;
    const ov = overrideMap.get(slot.id);
    if (ov?.skipped && !includeSkipped) continue;

    resolved.push({
      slotId: slot.id,
      space,
      date: dateKey,
      title: ov?.title ?? slot.title,
      startTime: ov?.startTime ?? slot.startTime,
      endTime: ov?.endTime ?? slot.endTime,
      categoryId: slot.categoryId,
      notes: ov?.notes ?? slot.notes,
      isOverridden: Boolean(ov && !ov.skipped),
      isSkipped: Boolean(ov?.skipped),
      googleEventId: slot.googleEventId,
      hasConflict: false,
    });
  }

  resolved.sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

  // Detect overlaps among active (non-skipped) slots
  for (let i = 0; i < resolved.length; i++) {
    if (resolved[i].isSkipped) continue;
    const aStart = toMinutes(resolved[i].startTime);
    const aEnd = toMinutes(resolved[i].endTime);
    for (let j = i + 1; j < resolved.length; j++) {
      if (resolved[j].isSkipped) continue;
      const bStart = toMinutes(resolved[j].startTime);
      const bEnd = toMinutes(resolved[j].endTime);
      if (bStart < aEnd && bEnd > aStart) {
        resolved[i].hasConflict = true;
        resolved[j].hasConflict = true;
      }
    }
  }

  return resolved;
}

/**
 * Checks whether a candidate weekly slot overlaps any existing enabled slot
 * on shared days of the week.
 */
export function findWeeklySlotConflicts(
  candidate: Pick<WeeklySlot, 'daysOfWeek' | 'startTime' | 'endTime'>,
  existing: WeeklySlot[],
  excludeId?: string
): Array<{ slot: WeeklySlot; sharedDays: number[] }> {
  const cStart = toMinutes(candidate.startTime);
  const cEnd = toMinutes(candidate.endTime);
  if (cEnd <= cStart) return [];

  const matches: Array<{ slot: WeeklySlot; sharedDays: number[] }> = [];
  for (const s of existing) {
    if (!s.enabled || s.id === excludeId) continue;
    const sharedDays = candidate.daysOfWeek.filter((d) => s.daysOfWeek.includes(d));
    if (sharedDays.length === 0) continue;
    const sStart = toMinutes(s.startTime);
    const sEnd = toMinutes(s.endTime);
    if (cStart < sEnd && cEnd > sStart) {
      matches.push({ slot: s, sharedDays });
    }
  }
  return matches;
}
