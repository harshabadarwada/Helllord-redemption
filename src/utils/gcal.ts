import type { CalendarEvent, DomainSpace, WeeklySlot } from '../types/models';
import { addDays, parseDateKey, toDateKey } from './dates';

const RRULE_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

const pad = (n: number) => String(n).padStart(2, '0');

function toGoogleDateTimeLocal(dateKey: string, hhmm: string): string {
  const [y, m, d] = dateKey.split('-');
  const [hh, mm] = (hhmm || '09:00').split(':');
  return `${y}${m}${d}T${pad(Number(hh))}${pad(Number(mm))}00`;
}

function toGoogleDateOnly(dateKey: string): string {
  return dateKey.replace(/-/g, '');
}

function getNextOccurrenceDate(daysOfWeek: number[], fromDateKey: string = toDateKey()): string {
  const set = new Set(daysOfWeek);
  for (let i = 0; i < 7; i++) {
    const candidate = addDays(fromDateKey, i);
    if (set.has(parseDateKey(candidate).getDay())) return candidate;
  }
  return fromDateKey;
}

function buildWeeklyRRule(daysOfWeek: number[]): string {
  const byDay = [...new Set(daysOfWeek)]
    .sort((a, b) => a - b)
    .map((d) => RRULE_DAYS[d])
    .join(',');
  return `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`;
}

function escapeICS(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Zero-setup Google Calendar deep link for any single event or resolved day slot.
 */
export function buildGoogleCalendarEventUrl(params: {
  title: string;
  date: string;
  startTime?: string;
  endTime?: string;
  notes?: string;
  recurDaysOfWeek?: number[];
}): string {
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', params.title);
  url.searchParams.set('ctz', getBrowserTimeZone());

  if (params.startTime) {
    const start = toGoogleDateTimeLocal(params.date, params.startTime);
    let endDate = params.date;
    let endTime = params.endTime;
    if (!endTime) {
      const [h, m] = params.startTime.split(':').map(Number);
      const total = (h || 0) * 60 + (m || 0) + 60;
      endTime = `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
      if (total >= 1440) endDate = addDays(params.date, 1);
    }
    const end = toGoogleDateTimeLocal(endDate, endTime);
    url.searchParams.set('dates', `${start}/${end}`);
  } else {
    const nextDay = addDays(params.date, 1);
    url.searchParams.set('dates', `${toGoogleDateOnly(params.date)}/${toGoogleDateOnly(nextDay)}`);
  }

  if (params.recurDaysOfWeek && params.recurDaysOfWeek.length > 0) {
    url.searchParams.set('recur', buildWeeklyRRule(params.recurDaysOfWeek));
  }

  if (params.notes) {
    url.searchParams.set('details', params.notes);
  }

  return url.toString();
}

export function buildGoogleCalendarSlotUrl(slot: WeeklySlot): string {
  const firstDate = getNextOccurrenceDate(slot.daysOfWeek);
  return buildGoogleCalendarEventUrl({
    title: slot.title,
    date: firstDate,
    startTime: slot.startTime,
    endTime: slot.endTime,
    notes: slot.notes ? `${slot.notes}\n\n[Redemption · ${slot.space}]` : `[Redemption · ${slot.space}]`,
    recurDaysOfWeek: slot.daysOfWeek,
  });
}

/**
 * Generates an RFC 5545 `.ics` file for instant import into Google Calendar or Apple Calendar.
 */
export function buildICSFeed(params: {
  calendarName: string;
  events: CalendarEvent[];
  weeklySlots: WeeklySlot[];
}): string {
  const tz = getBrowserTimeZone();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Redemption 2027//Life Tracker//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICS(params.calendarName)}`,
    `X-WR-TIMEZONE:${tz}`,
  ];

  // Recurring fixed weekly slots
  for (const slot of params.weeklySlots) {
    if (!slot.enabled || slot.daysOfWeek.length === 0) continue;
    const startDate = getNextOccurrenceDate(slot.daysOfWeek);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${slot.id}@redemption-2027.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${tz}:${toGoogleDateTimeLocal(startDate, slot.startTime)}`,
      `DTEND;TZID=${tz}:${toGoogleDateTimeLocal(startDate, slot.endTime)}`,
      buildWeeklyRRule(slot.daysOfWeek),
      `SUMMARY:${escapeICS(slot.title)}`,
      `DESCRIPTION:${escapeICS(slot.notes ? `${slot.notes} (${slot.space})` : `Redemption · ${slot.space} fixed slot`)}`,
      'END:VEVENT'
    );
  }

  // One-off local events
  for (const ev of params.events) {
    if (ev.source === 'gcal') continue;
    lines.push('BEGIN:VEVENT', `UID:${ev.id}@redemption-2027.local`, `DTSTAMP:${stamp}`);
    if (ev.startTime) {
      let endDate = ev.date;
      let endTime = ev.endTime;
      if (!endTime) {
        const [h, m] = ev.startTime.split(':').map(Number);
        const total = (h || 0) * 60 + (m || 0) + 60;
        endTime = `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
        if (total >= 1440) endDate = addDays(ev.date, 1);
      }
      lines.push(
        `DTSTART;TZID=${tz}:${toGoogleDateTimeLocal(ev.date, ev.startTime)}`,
        `DTEND;TZID=${tz}:${toGoogleDateTimeLocal(endDate, endTime)}`
      );
    } else {
      lines.push(
        `DTSTART;VALUE=DATE:${toGoogleDateOnly(ev.date)}`,
        `DTEND;VALUE=DATE:${toGoogleDateOnly(addDays(ev.date, 1))}`
      );
    }
    lines.push(`SUMMARY:${escapeICS(ev.title)}`);
    if (ev.notes) lines.push(`DESCRIPTION:${escapeICS(ev.notes)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// ---------- Free Client-Side Google Calendar OAuth2 (Google Identity Services) ----------

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GCAL_SCOPES = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';

interface GISGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: { access_token?: string; error?: string; error_description?: string; expires_in?: number }) => void;
      }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
    };
  };
}

let gisLoadPromise: Promise<void> | null = null;

function loadGISScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));
  if ((window as unknown as { google?: GISGlobal }).google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google Identity Services. Check network or blockers.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function requestGoogleAccessToken(clientId: string, prompt: '' | 'consent' = 'consent'): Promise<{
  token: string;
  expiresAt: number;
}> {
  if (!clientId.trim()) {
    throw new Error('Add your Google OAuth Client ID first.');
  }
  await loadGISScript();
  const g = (window as unknown as { google?: GISGlobal }).google;
  if (!g?.accounts?.oauth2) {
    throw new Error('Google Identity Services failed to initialize.');
  }

  return new Promise((resolve, reject) => {
    const tokenClient = g.accounts!.oauth2!.initTokenClient({
      client_id: clientId.trim(),
      scope: GCAL_SCOPES,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google sign-in was cancelled.'));
          return;
        }
        const expiresIn = resp.expires_in ?? 3500;
        resolve({ token: resp.access_token, expiresAt: Date.now() + expiresIn * 1000 });
      },
    });
    tokenClient.requestAccessToken({ prompt });
  });
}

export interface GCalSummary {
  id: string;
  summary: string;
  primary?: boolean;
}

export async function listGoogleCalendars(accessToken: string): Promise<GCalSummary[]> {
  const res = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error('Failed to load Google Calendars. Please reconnect.');
  const json = (await res.json()) as { items?: GCalSummary[] };
  return json.items ?? [];
}

function buildGCalBodyForEvent(ev: CalendarEvent) {
  const tz = getBrowserTimeZone();
  if (ev.startTime) {
    let endDate = ev.date;
    let endTime = ev.endTime;
    if (!endTime) {
      const [h, m] = ev.startTime.split(':').map(Number);
      const total = (h || 0) * 60 + (m || 0) + 60;
      endTime = `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
      if (total >= 1440) endDate = addDays(ev.date, 1);
    }
    return {
      summary: ev.title,
      description: ev.notes || `Redemption · ${ev.space}`,
      start: { dateTime: `${ev.date}T${ev.startTime}:00`, timeZone: tz },
      end: { dateTime: `${endDate}T${endTime}:00`, timeZone: tz },
    };
  }
  return {
    summary: ev.title,
    description: ev.notes || `Redemption · ${ev.space}`,
    start: { date: ev.date },
    end: { date: addDays(ev.date, 1) },
  };
}

function buildGCalBodyForSlot(slot: WeeklySlot) {
  const tz = getBrowserTimeZone();
  const startDate = getNextOccurrenceDate(slot.daysOfWeek);
  return {
    summary: slot.title,
    description: slot.notes ? `${slot.notes}\n\n[Redemption · ${slot.space} slot]` : `[Redemption · ${slot.space} fixed slot]`,
    start: { dateTime: `${startDate}T${slot.startTime}:00`, timeZone: tz },
    end: { dateTime: `${startDate}T${slot.endTime}:00`, timeZone: tz },
    recurrence: [buildWeeklyRRule(slot.daysOfWeek)],
  };
}

export async function upsertGoogleCalendarEvent(
  accessToken: string,
  calendarId: string,
  event: CalendarEvent
): Promise<{ googleEventId: string; calendarId: string }> {
  const calId = encodeURIComponent(calendarId || 'primary');
  const body = buildGCalBodyForEvent(event);
  const url = event.googleEventId
    ? `https://www.googleapis.com/calendar/v3/calendars/${calId}/events/${encodeURIComponent(event.googleEventId)}`
    : `https://www.googleapis.com/calendar/v3/calendars/${calId}/events`;
  const res = await fetch(url, {
    method: event.googleEventId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Google Calendar sync failed (${res.status}).`);
  }
  const created = (await res.json()) as { id: string };
  return { googleEventId: created.id, calendarId: calendarId || 'primary' };
}

export async function upsertGoogleCalendarSlot(
  accessToken: string,
  calendarId: string,
  slot: WeeklySlot
): Promise<{ googleEventId: string; calendarId: string }> {
  const calId = encodeURIComponent(calendarId || 'primary');
  const body = buildGCalBodyForSlot(slot);
  const url = slot.googleEventId
    ? `https://www.googleapis.com/calendar/v3/calendars/${calId}/events/${encodeURIComponent(slot.googleEventId)}`
    : `https://www.googleapis.com/calendar/v3/calendars/${calId}/events`;
  const res = await fetch(url, {
    method: slot.googleEventId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Google Calendar slot sync failed (${res.status}).`);
  }
  const created = (await res.json()) as { id: string };
  return { googleEventId: created.id, calendarId: calendarId || 'primary' };
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  calendarId: string,
  googleEventId: string
): Promise<void> {
  const calId = encodeURIComponent(calendarId || 'primary');
  await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${calId}/events/${encodeURIComponent(googleEventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  ).catch(() => {});
}

export async function pullGoogleCalendarEvents(
  accessToken: string,
  calendarId: string,
  space: DomainSpace,
  categoryId: string,
  daysBack = 7,
  daysAhead = 60
): Promise<Array<Omit<CalendarEvent, 'id' | 'createdAt'>>> {
  const today = toDateKey();
  const timeMin = new Date(`${addDays(today, -daysBack)}T00:00:00`).toISOString();
  const timeMax = new Date(`${addDays(today, daysAhead)}T23:59:59`).toISOString();
  const calId = encodeURIComponent(calendarId || 'primary');
  const url =
    `https://www.googleapis.com/calendar/v3/calendars/${calId}/events` +
    `?singleEvents=true&orderBy=startTime&maxResults=250` +
    `&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Could not fetch events from Google Calendar (${res.status}).`);
  const json = (await res.json()) as {
    items?: Array<{
      id: string;
      status?: string;
      summary?: string;
      description?: string;
      start?: { date?: string; dateTime?: string };
      end?: { date?: string; dateTime?: string };
    }>;
  };

  const results: Array<Omit<CalendarEvent, 'id' | 'createdAt'>> = [];
  for (const item of json.items ?? []) {
    if (item.status === 'cancelled' || !item.summary) continue;
    if (item.start?.dateTime) {
      const startDt = new Date(item.start.dateTime);
      const endDt = item.end?.dateTime ? new Date(item.end.dateTime) : null;
      results.push({
        space,
        title: item.summary,
        date: toDateKey(startDt),
        startTime: `${pad(startDt.getHours())}:${pad(startDt.getMinutes())}`,
        endTime: endDt ? `${pad(endDt.getHours())}:${pad(endDt.getMinutes())}` : undefined,
        categoryId,
        notes: item.description,
        source: 'gcal',
        googleEventId: item.id,
        googleCalendarId: calendarId || 'primary',
        syncedAt: new Date().toISOString(),
      });
    } else if (item.start?.date) {
      results.push({
        space,
        title: item.summary,
        date: item.start.date,
        categoryId,
        notes: item.description,
        source: 'gcal',
        googleEventId: item.id,
        googleCalendarId: calendarId || 'primary',
        syncedAt: new Date().toISOString(),
      });
    }
  }
  return results;
}
