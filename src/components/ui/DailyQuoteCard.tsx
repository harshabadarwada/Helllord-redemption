import React, { useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Copy, Download, Sparkles } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadFile } from '../../store/storage';
import { getDailyQuote, QUOTES_365 } from '../../data/quotes365';
import { getDayOfYear, toDateKey } from '../../utils/dates';

interface DailyQuoteCardProps {
  accent: string;
  compact?: boolean;
}

export const DailyQuoteCard: React.FC<DailyQuoteCardProps> = ({ accent, compact = false }) => {
  const { state, updateSettings, notify } = useAppStore();
  const todayDay = Math.min(365, Math.max(1, getDayOfYear(toDateKey())));
  const [dayOffset, setDayOffset] = useState(0);

  const displayDay = (((todayDay - 1 + dayOffset) % 365) + 365) % 365 + 1;
  const quote = getDailyQuote(displayDay);

  const reminderEnabled = state.settings.quoteReminderEnabled;
  const reminderTime = state.settings.quoteReminderTime || '07:00';

  const copyQuote = () => {
    navigator.clipboard?.writeText(`Day ${quote.day}/365: "${quote.text}"`).catch(() => {});
    notify('Quote copied');
  };

  const toggleReminder = async () => {
    if (!reminderEnabled) {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        const perm = await Notification.requestPermission().catch(() => 'denied');
        if (perm === 'granted') {
          updateSettings({ quoteReminderEnabled: true });
          notify(`Morning quote reminder armed for ${reminderTime}`);
          return;
        }
        notify('Notifications blocked — use the .ics alarm button for guaranteed daily pings!');
        return;
      }
      updateSettings({ quoteReminderEnabled: true });
      notify(`Morning quote reminder set for ${reminderTime}`);
    } else {
      updateSettings({ quoteReminderEnabled: false });
      notify('In-app morning reminder turned off');
    }
  };

  /**
   * Generates a 365-event `.ics` calendar file with EVERY day's unique quote
   * so Apple Calendar / Google Calendar pings the user every morning of 2027!
   */
  const download365AlarmICS = () => {
    const [hh, mm] = reminderTime.split(':').map(Number);
    const pad = (n: number) => String(n).padStart(2, '0');
    const year = state.settings.activeYear || 2027;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;');

    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Redemption 2027//365 Morning Quotes//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Redemption · 365 Daily Quotes',
      `X-WR-TIMEZONE:${tz}`,
    ];

    for (let d = 1; d <= 365; d++) {
      const dt = new Date(year, 0, d, 12, 0, 0);
      const ymd = `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}`;
      const start = `${ymd}T${pad(hh || 7)}${pad(mm || 0)}00`;
      const endMin = (hh || 7) * 60 + (mm || 0) + 10;
      const end = `${ymd}T${pad(Math.floor(endMin / 60) % 24)}${pad(endMin % 60)}00`;
      const text = QUOTES_365[d - 1];
      lines.push(
        'BEGIN:VEVENT',
        `UID:redemption-quote-${year}-${d}@redemption.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${tz}:${start}`,
        `DTEND;TZID=${tz}:${end}`,
        `SUMMARY:${esc(`Day ${d}/365 · ${text}`)}`,
        `DESCRIPTION:${esc(`[ SYSTEM · DAY ${d} OF 365 ]\n"${text}"`)}`,
        'BEGIN:VALARM',
        'TRIGGER:PT0M',
        'ACTION:DISPLAY',
        `DESCRIPTION:${esc(text)}`,
        'END:VALARM',
        'END:VEVENT'
      );
    }

    lines.push('END:VCALENDAR');
    downloadFile(`redemption-${year}-365-morning-quotes.ics`, lines.join('\r\n'), 'text/calendar;charset=utf-8');
    notify('365 morning quote alarms downloaded!');
  };

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#141418] px-4 py-3">
        <div className="min-w-0">
          <div className="text-[10px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
            Day {quote.day}/365 · Daily Quote
          </div>
          <p className="mt-0.5 truncate text-[13px] font-medium text-[#F4F4F5]">
            “{quote.text}”
          </p>
        </div>
        <button
          type="button"
          onClick={copyQuote}
          aria-label="Copy quote"
          className="shrink-0 p-1.5 text-[#71717A] hover:text-[#F4F4F5]"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <section className="sys-panel space-y-3.5 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10.5px] font-bold tracking-[0.12em] uppercase" style={{ color: accent }}>
          <Sparkles className="h-3.5 w-3.5" />
          [ Day {quote.day} / 365 · Morning Quote ]
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDayOffset((o) => o - 1)}
            aria-label="Previous quote"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          {dayOffset !== 0 && (
            <button
              type="button"
              onClick={() => setDayOffset(0)}
              className="rounded-lg border border-white/[0.08] px-2 py-1 text-[10.5px] text-[#D4D4D8]"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => setDayOffset((o) => o + 1)}
            aria-label="Next quote"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={copyQuote}
            aria-label="Copy quote"
            className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <blockquote className="text-[17px] leading-snug font-semibold tracking-[-0.015em] text-[#F4F4F5] sm:text-[19px]">
        “{quote.text}”
      </blockquote>

      <div className="hairline-t flex flex-wrap items-center justify-between gap-2 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleReminder}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition ${
              reminderEnabled
                ? 'border-white/25 bg-white/[0.08] text-[#F4F4F5]'
                : 'border-white/[0.08] text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" style={{ color: reminderEnabled ? accent : undefined }} />
            {reminderEnabled ? `Reminder On (${reminderTime})` : 'Morning Reminder'}
          </button>
          <input
            type="time"
            value={reminderTime}
            onChange={(e) => updateSettings({ quoteReminderTime: e.target.value })}
            aria-label="Morning quote reminder time"
            className="tabular rounded-lg border border-white/[0.08] bg-[#141418] px-2 py-1 text-[11.5px] text-[#D4D4D8] outline-none"
          />
        </div>

        <button
          type="button"
          onClick={download365AlarmICS}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-[#141418] px-2.5 py-1.5 text-[11.5px] font-medium text-[#D4D4D8] transition hover:border-white/25 hover:text-[#F4F4F5]"
          title="Download 365 daily morning alarms for Apple Calendar / Google Calendar"
        >
          <Download className="h-3.5 w-3.5" />
          365 Alarms (.ics)
        </button>
      </div>
    </section>
  );
};
