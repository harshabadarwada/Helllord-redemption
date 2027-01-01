import React, { useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw, Upload, Download } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { validateImportedState } from '../../store/storage';
import {
  isSupabaseConfigured,
  loadSupabaseConfig,
  loadSupabaseSession,
  saveSupabaseConfig,
  supabasePullState,
  supabasePushState,
  supabaseSignIn,
  supabaseSignOut,
  supabaseSignUp,
  type SupabaseSession,
} from '../../utils/supabase';
import { Segmented } from '../ui/Segmented';

export const CloudSyncCard: React.FC<{
  session: SupabaseSession | null;
  onSessionChange: (next: SupabaseSession | null) => void;
  lastCloudSync: string | null;
  onLastCloudSync: (iso: string | null) => void;
  syncStatus: 'idle' | 'syncing' | 'error';
  onSyncStatus: (s: 'idle' | 'syncing' | 'error') => void;
}> = ({ session, onSessionChange, lastCloudSync, onLastCloudSync, syncStatus, onSyncStatus }) => {
  const { state, replaceAllState, notify } = useAppStore();

  const initialCfg = loadSupabaseConfig();
  const [url, setUrl] = useState(initialCfg.url);
  const [anonKey, setAnonKey] = useState(initialCfg.anonKey);
  const [showConfig, setShowConfig] = useState(!isSupabaseConfigured(initialCfg));

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const cfg = { url: url.trim(), anonKey: anonKey.trim() };
  const configured = isSupabaseConfigured(cfg);

  const handleSaveConfig = () => {
    saveSupabaseConfig(cfg);
    if (!isSupabaseConfigured(cfg)) {
      notify('Enter a valid https:// Supabase URL and anon key');
      return;
    }
    setShowConfig(false);
    notify('Supabase project saved');
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured) {
      notify('Configure Supabase URL & anon key first');
      return;
    }
    saveSupabaseConfig(cfg);
    setBusy(true);
    try {
      if (authMode === 'signup') {
        const res = await supabaseSignUp(cfg, email, password);
        if (res.needsConfirm) {
          notify('Check your email to confirm your account, then sign in');
        } else if (res.session) {
          onSessionChange(res.session);
          notify('Account created & connected');
        }
      } else {
        const nextSession = await supabaseSignIn(cfg, email, password);
        onSessionChange(nextSession);
        setPassword('');
        notify('Signed in — checking cloud backup…');
        // Auto-check cloud snapshot on sign-in
        try {
          const remote = await supabasePullState(cfg, nextSession);
          if (remote?.state) {
            const validated = validateImportedState(JSON.stringify(remote.state));
            if (validated.ok) {
              replaceAllState(validated.state);
              onLastCloudSync(remote.updatedAt);
              notify('Cloud data synced to this device');
            }
          } else {
            // Cloud is empty — push current local state up automatically
            const ts = await supabasePushState(cfg, nextSession, state);
            onLastCloudSync(ts);
            notify('Local data backed up to Supabase');
          }
        } catch {
          // Non-fatal; user can tap Push/Pull manually
        }
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    if (!session) return;
    onSyncStatus('syncing');
    try {
      const remote = await supabasePullState(cfg, session);
      if (!remote) {
        notify('No cloud snapshot found yet — push local data first');
        onSyncStatus('idle');
        return;
      }
      const validated = validateImportedState(JSON.stringify(remote.state));
      if (!validated.ok) {
        notify('Cloud data format could not be validated');
        onSyncStatus('error');
        return;
      }
      replaceAllState(validated.state);
      onLastCloudSync(remote.updatedAt);
      onSyncStatus('idle');
      notify('Pulled latest data from Supabase');
    } catch (err) {
      onSyncStatus('error');
      notify(err instanceof Error ? err.message : 'Pull failed');
    }
  };

  const handlePush = async () => {
    if (!session) return;
    onSyncStatus('syncing');
    try {
      const ts = await supabasePushState(cfg, session, state);
      onLastCloudSync(ts);
      onSyncStatus('idle');
      notify('Pushed local data to Supabase');
    } catch (err) {
      onSyncStatus('error');
      notify(err instanceof Error ? err.message : 'Push failed');
    }
  };

  const handleSignOut = async () => {
    await supabaseSignOut(cfg, loadSupabaseSession());
    onSessionChange(null);
    onLastCloudSync(null);
    notify('Signed out of cloud sync');
  };

  return (
    <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            {session ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
            Cloud Sync · Supabase (Free Tier)
          </div>
          <p className="text-[13px] text-[#A1A1AA]">
            {session
              ? `Signed in as ${session.user.email || 'user'} · auto-syncs across iPhone & web.`
              : 'Sync all Work, Personal, habits, money & slots across iPhone and desktop for $0.'}
          </p>
          {lastCloudSync && (
            <p className="tabular text-[11.5px] text-[#71717A]">
              Last cloud sync: {new Date(lastCloudSync).toLocaleString()}
              {syncStatus === 'syncing' ? ' · Syncing…' : syncStatus === 'error' ? ' · Needs retry' : ''}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowConfig((v) => !v)}
          className="btn-ghost px-3 py-1.5 text-[12px]"
        >
          {showConfig ? 'Hide Keys' : 'Project Keys'}
        </button>
      </div>

      {/* Supabase Project Config */}
      {showConfig && (
        <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#141418] p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label">Supabase Project URL</label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxx.supabase.co"
                className="field font-mono text-[12.5px]"
              />
            </div>
            <div>
              <label className="field-label">Supabase Anon (Public) Key</label>
              <input
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOi..."
                className="field font-mono text-[12.5px]"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#71717A]">
            <span>
              Run <code className="text-[#D4D4D8]">supabase/schema.sql</code> once in Supabase SQL Editor.
            </span>
            <button type="button" onClick={handleSaveConfig} className="btn-ghost px-3 py-1.5 text-[12px] text-[#F4F4F5]">
              Save Keys
            </button>
          </div>
        </div>
      )}

      {/* Signed-in Sync Controls */}
      {session ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncStatus === 'syncing'}
            onClick={handlePush}
            className="btn-primary px-3.5 py-2 text-[12.5px]"
          >
            {syncStatus === 'syncing' ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            Push to Cloud
          </button>
          <button
            type="button"
            disabled={syncStatus === 'syncing'}
            onClick={handlePull}
            className="btn-ghost px-3.5 py-2 text-[12.5px]"
          >
            <Download className="h-3.5 w-3.5" />
            Pull from Cloud
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="btn-ghost px-3 py-2 text-[12.5px] sm:ml-auto"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      ) : (
        <form onSubmit={handleAuth} className="space-y-3 rounded-xl border border-white/[0.07] bg-[#141418] p-4">
          <Segmented
            options={[
              { value: 'signin', label: 'Sign In' },
              { value: 'signup', label: 'Create Account' },
            ]}
            value={authMode}
            onChange={(v) => setAuthMode(v as 'signin' | 'signup')}
            size="sm"
            fullWidth
          />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="field"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="field"
            />
          </div>
          <div className="flex items-center justify-end">
            <button type="submit" disabled={!configured || busy} className="btn-primary px-4 py-2 text-[13px]">
              {busy ? 'Working…' : authMode === 'signin' ? 'Sign In & Sync' : 'Create Account'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
