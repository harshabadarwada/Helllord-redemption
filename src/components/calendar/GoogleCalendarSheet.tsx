import React, { useState } from 'react';
import { Calendar, ChevronDown, Download, ExternalLink, RefreshCw, Unlink } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadFile } from '../../store/storage';
import { buildICSFeed } from '../../utils/gcal';
import { Sheet } from '../ui/Sheet';

interface GoogleCalendarSheetProps {
  open: boolean;
  onClose: () => void;
}

export const GoogleCalendarSheet: React.FC<GoogleCalendarSheetProps> = ({ open, onClose }) => {
  const {
    state,
    gcalConnected,
    gcalSyncing,
    gcalCalendars,
    updateGoogleSettings,
    connectGoogleCalendar,
    disconnectGoogleCalendar,
    syncGoogleCalendar,
    notify,
  } = useAppStore();

  const [showAdvanced, setShowAdvanced] = useState(Boolean(state.settings.googleCalendar.clientId));
  const gc = state.settings.googleCalendar;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://hellworld.in';

  const exportICS = (scope: 'work' | 'personal' | 'all') => {
    const events =
      scope === 'work'
        ? state.work.events
        : scope === 'personal'
        ? state.personal.events
        : [...state.work.events, ...state.personal.events];
    const weeklySlots =
      scope === 'work'
        ? state.work.weeklySlots
        : scope === 'personal'
        ? state.personal.weeklySlots
        : [...state.work.weeklySlots, ...state.personal.weeklySlots];

    const ics = buildICSFeed({
      calendarName:
        scope === 'all' ? 'Redemption · 2027' : `Redemption · ${scope === 'work' ? 'Work' : 'Personal'}`,
      events,
      weeklySlots,
    });
    downloadFile(`redemption-${scope}-2027.ics`, ics, 'text/calendar;charset=utf-8');
    notify('Schedule downloaded — tap to open in Apple / Google Calendar');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Google Calendar"
      subtitle="1-tap export or live two-way sync."
      maxWidthClass="md:max-w-[480px]"
    >
      <div className="space-y-5">
        {/* Easiest Option — Works Immediately */}
        <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#141418] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F4F4F5]">
              <Calendar className="h-4 w-4 text-[#A1A1AA]" />
              Quick Add to Calendar
            </div>
            <a
              href="https://calendar.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11.5px] text-[#A1A1AA] transition hover:text-[#F4F4F5]"
            >
              Open GCal
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <p className="text-[12.5px] leading-relaxed text-[#71717A]">
            Download your recurring weekly slots &amp; events as a single file. On iPhone it opens straight in Apple Calendar; on desktop import it into Google Calendar in 10 seconds.
          </p>

          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => exportICS('work')} className="btn-ghost text-[12px] text-[#E4E4E7]">
              <Download className="h-3.5 w-3.5" />
              Work
            </button>
            <button type="button" onClick={() => exportICS('personal')} className="btn-ghost text-[12px] text-[#E4E4E7]">
              <Download className="h-3.5 w-3.5" />
              Personal
            </button>
            <button type="button" onClick={() => exportICS('all')} className="btn-primary text-[12px]">
              <Download className="h-3.5 w-3.5" />
              All
            </button>
          </div>
        </div>

        {/* Connected quick status */}
        {gcalConnected && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#A9BCA9]/25 bg-[#A9BCA9]/10 p-3.5">
            <div className="text-[13px] font-medium text-[#E4E4E7]">Live sync connected</div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={gcalSyncing}
                onClick={syncGoogleCalendar}
                className="btn-primary px-3 py-1.5 text-[12px]"
              >
                <RefreshCw className={`h-3 w-3 ${gcalSyncing ? 'animate-spin' : ''}`} />
                {gcalSyncing ? 'Syncing…' : 'Sync'}
              </button>
              <button
                type="button"
                onClick={disconnectGoogleCalendar}
                aria-label="Disconnect"
                className="btn-ghost px-2 py-1.5"
              >
                <Unlink className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Live OAuth Setup (hidden clutter by default!) */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#101013]">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left text-[13px] font-medium text-[#D4D4D8] transition hover:text-[#F4F4F5]"
          >
            <span>Advanced · Live Two-Way Auto-Sync</span>
            <ChevronDown
              className={`h-4 w-4 text-[#71717A] transition-transform duration-200 ${
                showAdvanced ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showAdvanced && (
            <div className="hairline-t space-y-4 px-4 pt-4 pb-4">
              <div>
                <label className="field-label">Google OAuth Client ID</label>
                <input
                  value={gc.clientId}
                  onChange={(e) => updateGoogleSettings({ clientId: e.target.value })}
                  placeholder="xxxx.apps.googleusercontent.com"
                  className="field font-mono text-[12px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="field-label">Work Calendar</label>
                  {gcalCalendars.length > 0 ? (
                    <select
                      value={gc.workCalendarId}
                      onChange={(e) => updateGoogleSettings({ workCalendarId: e.target.value })}
                      className="field text-[12px]"
                    >
                      {gcalCalendars.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#111114]">
                          {c.summary}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={gc.workCalendarId}
                      onChange={(e) => updateGoogleSettings({ workCalendarId: e.target.value })}
                      placeholder="primary"
                      className="field text-[12px]"
                    />
                  )}
                </div>
                <div>
                  <label className="field-label">Personal Calendar</label>
                  {gcalCalendars.length > 0 ? (
                    <select
                      value={gc.personalCalendarId}
                      onChange={(e) => updateGoogleSettings({ personalCalendarId: e.target.value })}
                      className="field text-[12px]"
                    >
                      {gcalCalendars.map((c) => (
                        <option key={c.id} value={c.id} className="bg-[#111114]">
                          {c.summary}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={gc.personalCalendarId}
                      onChange={(e) => updateGoogleSettings({ personalCalendarId: e.target.value })}
                      placeholder="primary"
                      className="field text-[12px]"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-[12px] text-[#A1A1AA]">
                  <input
                    type="checkbox"
                    checked={gc.autoSync}
                    onChange={(e) => updateGoogleSettings({ autoSync: e.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-white"
                  />
                  Auto-push changes
                </label>
                {!gcalConnected && (
                  <button
                    type="button"
                    disabled={!gc.clientId.trim() || gcalSyncing}
                    onClick={connectGoogleCalendar}
                    className="btn-primary px-3.5 py-1.5 text-[12px]"
                  >
                    Connect Google
                  </button>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-[#71717A]">
                Origin to whitelist in Google Cloud Console: <code className="break-all text-[#D4D4D8]">{origin}</code>
              </p>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
};
