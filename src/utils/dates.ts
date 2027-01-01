const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7); // YYYY-MM
}

export function getYearFromKey(dateKey: string): number {
  return Number(dateKey.slice(0, 4));
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getDayOfYear(dateKey: string): number {
  const y = getYearFromKey(dateKey);
  return diffDays(`${y}-01-01`, dateKey) + 1;
}

export function getYearProgress(targetYear: number, todayKey: string = toDateKey()): {
  day: number;
  totalDays: number;
  percent: number;
  status: 'upcoming' | 'active' | 'past';
  daysUntilStart: number;
  daysRemaining: number;
} {
  const totalDays = getDaysInYear(targetYear);
  const todayYear = getYearFromKey(todayKey);
  if (todayYear < targetYear) {
    return {
      day: 0,
      totalDays,
      percent: 0,
      status: 'upcoming',
      daysUntilStart: Math.max(0, diffDays(todayKey, `${targetYear}-01-01`)),
      daysRemaining: totalDays,
    };
  }
  if (todayYear > targetYear) {
    return {
      day: totalDays,
      totalDays,
      percent: 100,
      status: 'past',
      daysUntilStart: 0,
      daysRemaining: 0,
    };
  }
  const day = Math.min(totalDays, Math.max(1, getDayOfYear(todayKey)));
  return {
    day,
    totalDays,
    percent: Math.round((day / totalDays) * 1000) / 10,
    status: 'active',
    daysUntilStart: 0,
    daysRemaining: totalDays - day,
  };
}

export function getISOWeekKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${pad(weekNo)}`;
}

export function getWeekDates(anchorKey: string, weekStartsOn: 0 | 1 = 1): string[] {
  const d = parseDateKey(anchorKey);
  const day = d.getDay();
  const diff = weekStartsOn === 1 ? (day === 0 ? -6 : 1 - day) : -day;
  d.setDate(d.getDate() + diff);
  const startKey = toDateKey(d);
  return Array.from({ length: 7 }, (_, i) => addDays(startKey, i));
}

export function getMonthCalendarGrid(year: number, monthIndex0: number, weekStartsOn: 0 | 1 = 1): Array<{
  dateKey: string;
  inMonth: boolean;
}> {
  const firstDay = new Date(year, monthIndex0, 1, 12);
  const startDow = firstDay.getDay();
  const offset = weekStartsOn === 1 ? (startDow === 0 ? 6 : startDow - 1) : startDow;
  const totalDays = getDaysInMonth(year, monthIndex0);
  const cells: Array<{ dateKey: string; inMonth: boolean }> = [];
  const startKey = addDays(`${year}-${pad(monthIndex0 + 1)}-01`, -offset);
  const cellCount = offset + totalDays > 35 ? 42 : 35;

  for (let i = 0; i < cellCount; i++) {
    const key = addDays(startKey, i);
    const inMonth = key.startsWith(`${year}-${pad(monthIndex0 + 1)}-`);
    cells.push({ dateKey: key, inMonth });
  }
  return cells;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m - 1) + delta, 1, 12);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function formatReadableDate(dateKey: string, options?: Intl.DateTimeFormatOptions): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', options ?? { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatFullDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1, 1, 12);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortWeekday(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
}

export function formatCurrency(amount: number, symbol: string): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString(symbol === '₹' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return amount < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function getCountdownLabel(targetKey: string | undefined, todayKey: string = toDateKey()): string | null {
  if (!targetKey) return null;
  const days = diffDays(todayKey, targetKey);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (days > 1) return `${days}d left`;
  return `${Math.abs(days)}d overdue`;
}

export function getISOWeekRangeFromKey(isoKey: string): { start: string; end: string } {
  const match = isoKey.match(/^(\d{4})-W(\d{2})$/);
  if (!match) {
    const today = toDateKey();
    const dates = getWeekDates(today, 1);
    return { start: dates[0], end: dates[6] };
  }
  const year = Number(match[1]);
  const week = Number(match[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Dow = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - jan4Dow + 1 + (week - 1) * 7);
  const start = `${monday.getUTCFullYear()}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`;
  return { start, end: addDays(start, 6) };
}

export function getGreeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return 'Quiet hours';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}
