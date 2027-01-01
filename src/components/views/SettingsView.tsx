import React, { useRef, useState } from 'react';
import { Calendar, Download, Plus, Share, Trash2, Upload, X } from 'lucide-react';
import type { AppTheme, DomainSpace, SeasonMode } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { MAX_REVIVES } from '../../store/defaults';
import { SEASONS } from '../../utils/seasons';
import { downloadFile, validateImportedState } from '../../store/storage';
import { toDateKey } from '../../utils/dates';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Segmented } from '../ui/Segmented';
import { GoogleCalendarSheet } from '../calendar/GoogleCalendarSheet';
import { CloudSyncCard } from '../settings/CloudSyncCard';
import type { SupabaseSession } from '../../utils/supabase';

interface SettingsViewProps {
  supabaseSession: SupabaseSession | null;
  onSupabaseSessionChange: (next: SupabaseSession | null) => void;
  lastCloudSync: string | null;
  onLastCloudSync: (iso: string | null) => void;
  syncStatus: 'idle' | 'syncing' | 'error';
  onSyncStatus: (s: 'idle' | 'syncing' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  supabaseSession,
  onSupabaseSessionChange,
  lastCloudSync,
  onLastCloudSync,
  syncStatus,
  onSyncStatus,
}) => {
  const {
    state,
    gcalConnected,
    updateSettings,
    addCategory,
    deleteCategory,
    addSkillTag,
    removeSkillTag,
    addWorkoutType,
    removeWorkoutType,
    replaceAllState,
    resetAllData,
    notify,
  } = useAppStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [manageSpace, setManageSpace] = useState<DomainSpace>('work');
  const [catDraft, setCatDraft] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [workoutDraft, setWorkoutDraft] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [gcalOpen, setGcalOpen] = useState(false);

  const handleExport = () => {
    const json = JSON.stringify(state, null, 2);
    downloadFile(`redemption-2027-backup-${toDateKey()}.json`, json, 'application/json');
    notify('Backup downloaded');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = validateImportedState(text);
    if (!res.ok) {
      notify(res.error);
      e.target.value = '';
      return;
    }
    replaceAllState(res.state);
    e.target.value = '';
  };

  return (
    <div className="animate-view space-y-8">
      <header>
        <h1 className="text-[26px] font-semibold tracking-[-0.03em] text-[#F4F4F5]">Settings</h1>
        <p className="mt-0.5 text-[13px] text-[#71717A]">
          Customize your tracker, manage categories, and back up your data.
        </p>
      </header>

      {/* General preferences */}
      <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <h2 className="text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
          Preferences
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label">Tracker name</label>
            <input
              value={state.settings.appName}
              onChange={(e) => updateSettings({ appName: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Subtitle / Year label</label>
            <input
              value={state.settings.subtitle}
              onChange={(e) => updateSettings({ subtitle: e.target.value })}
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Your name (optional)</label>
            <input
              value={state.settings.userName}
              onChange={(e) => updateSettings({ userName: e.target.value })}
              placeholder="Shown in greeting"
              className="field"
            />
          </div>
          <div>
            <label className="field-label">Currency symbol</label>
            <select
              value={state.settings.currency}
              onChange={(e) => updateSettings({ currency: e.target.value })}
              className="field"
            >
              <option value="₹" className="bg-[#111114]">₹ (INR)</option>
              <option value="$" className="bg-[#111114]">$ (USD)</option>
              <option value="€" className="bg-[#111114]">€ (EUR)</option>
              <option value="£" className="bg-[#111114]">£ (GBP)</option>
              <option value="¥" className="bg-[#111114]">¥ (JPY)</option>
              <option value="A$" className="bg-[#111114]">A$ (AUD)</option>
            </select>
          </div>
          <div>
            <label className="field-label">Weight unit</label>
            <Segmented
              options={[
                { value: 'kg', label: 'kg' },
                { value: 'lb', label: 'lb' },
              ]}
              value={state.settings.weightUnit}
              onChange={(v) => updateSettings({ weightUnit: v as 'kg' | 'lb' })}
              size="sm"
              fullWidth
            />
          </div>
          <div>
            <label className="field-label">Week starts on</label>
            <Segmented
              options={[
                { value: '1', label: 'Monday' },
                { value: '0', label: 'Sunday' },
              ]}
              value={String(state.settings.weekStartsOn)}
              onChange={(v) => updateSettings({ weekStartsOn: Number(v) as 0 | 1 })}
              size="sm"
              fullWidth
            />
          </div>
        </div>
        <div>
          <label className="field-label">Atmosphere / Theme</label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                { id: 'system', label: 'System', desc: 'Electric cyan abyss', swatch: '#0B1E33' },
                { id: 'espresso', label: 'Espresso', desc: 'Warm dark charcoal', swatch: '#1B1816' },
                { id: 'slate', label: 'Slate', desc: 'Calm twilight blue', swatch: '#161D27' },
                { id: 'obsidian', label: 'Obsidian', desc: 'Deep matte black', swatch: '#09090B' },
                { id: 'paper', label: 'Paper', desc: 'Soft warm daylight', swatch: '#F6F4EF' },
              ] as Array<{ id: AppTheme; label: string; desc: string; swatch: string }>
            ).map((t) => {
              const active = (state.settings.theme || 'system') === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateSettings({ theme: t.id })}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-white/30 bg-[#18181D]'
                      : 'border-white/[0.08] bg-[#141418] hover:border-white/18'
                  }`}
                >
                  <span
                    className="h-5 w-5 rounded-full border border-white/20"
                    style={{ backgroundColor: t.swatch }}
                  />
                  <span className="mt-2 text-[13px] font-semibold text-[#F4F4F5]">{t.label}</span>
                  <span className="text-[11px] text-[#71717A]">{t.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className="field-label">Seasonal Colors (2027)</label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {(
              [
                { id: 'auto', label: 'Auto', color: 'linear-gradient(135deg,#38BDF8,#34D399,#FBBF24,#FB7185)' },
                { id: 'winter', label: 'Winter', color: SEASONS.winter.accent },
                { id: 'spring', label: 'Spring', color: SEASONS.spring.accent },
                { id: 'summer', label: 'Summer', color: SEASONS.summer.accent },
                { id: 'autumn', label: 'Autumn', color: SEASONS.autumn.accent },
              ] as Array<{ id: SeasonMode; label: string; color: string }>
            ).map((s) => {
              const active = (state.settings.seasonMode || 'auto') === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => updateSettings({ seasonMode: s.id })}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] font-medium transition ${
                    active ? 'border-white/30 bg-[#18181D] text-[#F4F4F5]' : 'border-white/[0.08] bg-[#141418] text-[#A1A1AA]'
                  }`}
                >
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-[#71717A]">
            Auto shifts colors naturally: Winter Cyan → Spring Jade → Summer Amber → Autumn Crimson.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#141418] px-4 py-3 text-[12.5px]">
          <span className="text-[#A1A1AA]">2027 Revives remaining</span>
          <span className="tabular font-semibold text-[#F4F4F5]">
            {Math.max(0, MAX_REVIVES - (state.settings.revivesUsed || 0))} / {MAX_REVIVES}
          </span>
        </div>

        <div>
          <label className="field-label">Accent palette</label>
          <Segmented
            options={[
              { value: 'muted', label: 'Muted Slate / Sage' },
              { value: 'mono', label: 'Pure Monochrome' },
            ]}
            value={state.settings.accentMode}
            onChange={(v) => updateSettings({ accentMode: v as 'muted' | 'mono' })}
            size="sm"
            fullWidth
          />
        </div>
      </section>

      {/* Customizable Categories & Skill Tags */}
      <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            Categories & Skill Tags
          </h2>
          <Segmented
            options={[
              { value: 'work', label: 'Work' },
              { value: 'personal', label: 'Personal' },
            ]}
            value={manageSpace}
            onChange={(v) => setManageSpace(v as DomainSpace)}
            size="sm"
          />
        </div>

        {/* Categories */}
        <div className="space-y-2.5">
          <div className="text-[12px] text-[#A1A1AA]">Space categories</div>
          <div className="flex flex-wrap gap-2">
            {state.settings.categories[manageSpace].map((cat) => (
              <span
                key={cat.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#17171B] px-3 py-1.5 text-[12.5px] text-[#E4E4E7]"
              >
                {cat.label}
                {state.settings.categories[manageSpace].length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${cat.label}`}
                    onClick={() => deleteCategory(manageSpace, cat.id)}
                    className="text-[#52525B] hover:text-[#E49595]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!catDraft.trim()) return;
              addCategory(manageSpace, catDraft);
              setCatDraft('');
            }}
            className="flex gap-2"
          >
            <input
              value={catDraft}
              onChange={(e) => setCatDraft(e.target.value)}
              placeholder={`New ${manageSpace} category...`}
              className="field"
            />
            <button type="submit" className="btn-ghost shrink-0 px-3">
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Skill Tags */}
        <div className="hairline-t space-y-2.5 pt-4">
          <div className="text-[12px] text-[#A1A1AA]">
            {manageSpace === 'personal' ? 'Learning & skill tags' : 'Work skill tags'}
          </div>
          <div className="flex flex-wrap gap-2">
            {state.settings.skillTags[manageSpace].map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#17171B] px-3 py-1.5 text-[12.5px] text-[#E4E4E7]"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove ${tag}`}
                  onClick={() => removeSkillTag(manageSpace, tag)}
                  className="text-[#52525B] hover:text-[#E49595]"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tagDraft.trim()) return;
              addSkillTag(manageSpace, tagDraft);
              setTagDraft('');
            }}
            className="flex gap-2"
          >
            <input
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              placeholder="Add skill tag (e.g. Editing, Piano)..."
              className="field"
            />
            <button type="submit" className="btn-ghost shrink-0 px-3">
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Workout Types (Personal) */}
        {manageSpace === 'personal' && (
          <div className="hairline-t space-y-2.5 pt-4">
            <div className="text-[12px] text-[#A1A1AA]">Workout &amp; training types</div>
            <div className="flex flex-wrap gap-2">
              {state.settings.workoutTypes.map((wt) => (
                <span
                  key={wt}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-[#17171B] px-3 py-1.5 text-[12.5px] text-[#E4E4E7]"
                >
                  {wt}
                  {state.settings.workoutTypes.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove ${wt}`}
                      onClick={() => removeWorkoutType(wt)}
                      className="text-[#52525B] hover:text-[#E49595]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!workoutDraft.trim()) return;
                addWorkoutType(workoutDraft);
                setWorkoutDraft('');
              }}
              className="flex gap-2"
            >
              <input
                value={workoutDraft}
                onChange={(e) => setWorkoutDraft(e.target.value)}
                placeholder="Add workout type (e.g. Swimming, Calisthenics)..."
                className="field"
              />
              <button type="submit" className="btn-ghost shrink-0 px-3">
                <Plus className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Cloud Sync (Supabase Free Tier) */}
      <CloudSyncCard
        session={supabaseSession}
        onSessionChange={onSupabaseSessionChange}
        lastCloudSync={lastCloudSync}
        onLastCloudSync={onLastCloudSync}
        syncStatus={syncStatus}
        onSyncStatus={onSyncStatus}
      />

      {/* Google Calendar Integration */}
      <section className="card-elevate flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            <Calendar className="h-3.5 w-3.5" />
            Google Calendar
          </div>
          <p className="text-[13px] text-[#A1A1AA]">
            {gcalConnected
              ? 'Connected — events and weekly fixed slots auto-sync.'
              : '1-tap export to Google & Apple Calendar, or connect live sync.'}
          </p>
        </div>
        <button type="button" onClick={() => setGcalOpen(true)} className="btn-ghost text-[13px] text-[#F4F4F5]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${gcalConnected ? 'bg-[#A9BCA9]' : 'bg-[#52525B]'}`}
          />
          {gcalConnected ? 'Manage' : 'Connect'}
        </button>
      </section>

      {/* Install on iPhone & Free Hosting */}
      <section className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="flex items-center gap-2 text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
          <Share className="h-3.5 w-3.5" />
          Install on iPhone (Free App Experience)
        </div>
        <p className="text-[13.5px] leading-relaxed text-[#A1A1AA]">
          Host this app free on Cloudflare Pages, Vercel, or Netlify with your custom domain. Then open your domain in <span className="text-[#F4F4F5]">Safari</span> on iPhone, tap <span className="text-[#F4F4F5]">Share → Add to Home Screen</span>, and it launches full-screen offline like a native iOS app — with no Apple Developer fee.
        </p>
      </section>

      {/* Backup & Data Portability */}
      <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <h2 className="text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
          Data & Backups
        </h2>
        <p className="text-[13px] text-[#71717A]">
          All records are stored privately on this device (localStorage + IndexedDB). Export JSON backups regularly to move between iPhone and desktop.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleExport} className="btn-ghost">
            <Download className="h-4 w-4" />
            Export JSON Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-ghost"
          >
            <Upload className="h-4 w-4" />
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="btn-danger sm:ml-auto"
          >
            <Trash2 className="h-4 w-4" />
            Reset All Data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={resetOpen}
        title="Reset all data?"
        description="This permanently clears all Work, Personal, and review entries stored on this device. Export a JSON backup first if you want to keep anything."
        confirmLabel="Clear Everything"
        onConfirm={resetAllData}
        onClose={() => setResetOpen(false)}
      />

      <GoogleCalendarSheet open={gcalOpen} onClose={() => setGcalOpen(false)} />
    </div>
  );
};
