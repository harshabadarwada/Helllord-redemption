import React from 'react';
import { Check, Download, RefreshCw, Unlink } from 'lucide-react';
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

  const gc = state.settings.googleCalendar;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';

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
    downloadFile(`redemption-${scope}-schedule.ics`, ics, 'text/calendar;charset=utf-8');
    notify('Downloaded .ics file — import into Google Calendar');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Google Calendar Link"
      subtitle="Free two-way sync via your own Google OAuth Client ID, or instant .ics import."
      maxWidthClass="md:max-w-[520px]"
    >
      <div className="space-y-6">
        {/* Status & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#141418] p-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2 w-2 rounded-full ${gcalConnected ? 'bg-[#A9BCA9]' : 'bg-[#52525B]'}`}
            />
            <div>
              <div className="text-[13.5px] font-medium text-[#F4F4F5]">
                {gcalConnected ? 'Connected to Google Calendar' : 'Not connected'}
              </div>
              <div className="text-[11.5px] text-[#71717A]">
                {gc.lastSyncedAt
                  ? `Last synced ${new Date(gc.lastSyncedAt).toLocaleString()}`
                  : 'Instant .ics & GCal links work right now without setup'}
              </div>
            </div>
          </div>

          {gcalConnected ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={gcalSyncing}
                onClick={syncGoogleCalendar}
                className="btn-primary px-3.5 py-2 text-[12.5px]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${gcalSyncing ? 'animate-spin' : ''}`} />
                {gcalSyncing ? 'Syncing…' : 'Sync'}
              </button>
              <button
                type="button"
                onClick={disconnectGoogleCalendar}
                aria-label="Disconnect"
                className="btn-ghost px-2.5 py-2"
              >
                <Unlink className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!gc.clientId.trim() || gcalSyncing}
              onClick={connectGoogleCalendar}
              className="btn-primary px-4 py-2 text-[12.5px]"
            >
              Connect
            </button>
          )}
        </div>

        {/* Instant .ics Export (Zero Setup) */}
        <div className="space-y-2.5">
          <div className="text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Instant Export (.ics for Google & Apple Calendar)
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => exportICS('work')} className="btn-ghost text-[12px]">
              <Download className="h-3.5 w-3.5" />
              Work
            </button>
            <button type="button" onClick={() => exportICS('personal')} className="btn-ghost text-[12px]">
              <Download className="h-3.5 w-3.5" />
              Personal
            </button>
            <button type="button" onClick={() => exportICS('all')} className="btn-ghost text-[12px]">
              <Download className="h-3.5 w-3.5" />
              Combined
            </button>
          </div>
          <p className="text-[11.5px] leading-relaxed text-[#71717A]">
            Open Google Calendar on desktop → Settings → Import &amp; export → select the downloaded <code className="text-[#A1A1AA]">.ics</code> file. Recurring weekly slots carry their exact repeat schedule.
          </p>
        </div>

        {/* Live Auto-Sync OAuth Configuration */}
        <div className="hairline-t space-y-4 pt-5">
          <div className="text-[11px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Two-Way Auto-Sync (Optional · 100% Free)
          </div>

          <div>
            <label className="field-label">Google OAuth Client ID</label>
            <input
              value={gc.clientId}
              onChange={(e) => updateGoogleSettings({ clientId: e.target.value })}
              placeholder="1234567890-xxxx.apps.googleusercontent.com"
              className="field font-mono text-[12.5px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Work Calendar ID</label>
              {gcalCalendars.length > 0 ? (
                <select
                  value={gc.workCalendarId}
                  onChange={(e) => updateGoogleSettings({ workCalendarId: e.target.value })}
                  className="field text-[12.5px]"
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
                  className="field text-[12.5px]"
                />
              )}
            </div>
            <div>
              <label className="field-label">Personal Calendar ID</label>
              {gcalCalendars.length > 0 ? (
                <select
                  value={gc.personalCalendarId}
                  onChange={(e) => updateGoogleSettings({ personalCalendarId: e.target.value })}
                  className="field text-[12.5px]"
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
                  className="field text-[12.5px]"
                />
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#D4D4D8]">
              <input
                type="checkbox"
                checked={gc.autoSync}
                onChange={(e) => updateGoogleSettings({ autoSync: e.target.checked })}
                className="h-4 w-4 rounded accent-white"
              />
              Auto-push new/edited events &amp; fixed slots when connected
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] text-[#D4D4D8]">
              <input
                type="checkbox"
                checked={gc.pullEnabled}
                onChange={(e) => updateGoogleSettings({ pullEnabled: e.target.checked })}
                className="h-4 w-4 rounded accent-white"
              />
              Pull upcoming Google Calendar events into Calendar
            </label>
          </div>

          <div className="rounded-xl border border-white/[0.06] bg-[#101013] p-3.5 text-[11.5px] leading-relaxed text-[#71717A]">
            <div className="mb-1.5 flex items-center gap-1.5 font-medium text-[#A1A1AA]">
              <Check className="h-3.5 w-3.5" />
              Free 2-minute Google setup (no backend needed)
            </div>
            <ol className="list-decimal space-y-1 pl-4">
              <li>Open Google Cloud Console → create a free project → enable <span className="text-[#D4D4D8]">Google Calendar API</span>.</li>
              <li>Create <span className="text-[#D4D4D8]">OAuth Client ID (Web application)</span>.</li>
              <li>Add Authorized JavaScript origin: <code className="break-all text-[#D4D4D8]">{origin}</code></li>
              <li>Paste the Client ID above and tap <span className="text-[#D4D4D8]">Connect</span>.</li>
            </ol>
          </div>
        </div>
      </div>
    </Sheet>
  );
};
