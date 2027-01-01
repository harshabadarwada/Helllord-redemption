import React, { useState } from 'react';
import { CheckCircle2, Cloud, CloudOff, Download, LogOut, Mail, RefreshCw, Upload, Wifi } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { validateImportedState } from '../../store/storage';
import {
  handleToEmail,
  loadSupabaseConfig,
  loadSupabaseSession,
  supabasePing,
  supabasePullState,
  supabasePushState,
  supabaseSendMagicLink,
  supabaseSignIn,
  supabaseSignOut,
  supabaseSignUp,
  type SupabaseSession,
} from '../../utils/supabase';
import { Segmented } from '../ui/Segmented';

type LoginMethod = 'magic' | 'email' | 'custom';

export const CloudSyncCard: React.FC<{
  session: SupabaseSession | null;
  onSessionChange: (next: SupabaseSession | null) => void;
  lastCloudSync: string | null;
  onLastCloudSync: (iso: string | null) => void;
  syncStatus: 'idle' | 'syncing' | 'error';
  onSyncStatus: (s: 'idle' | 'syncing' | 'error') => void;
}> = ({ session, onSessionChange, lastCloudSync, onLastCloudSync, syncStatus, onSyncStatus }) => {
  const { state, replaceAllState, notify } = useAppStore();

  const [method, setMethod] = useState<LoginMethod>('magic');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [pingResult, setPingResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pinging, setPinging] = useState(false);

  const cfg = loadSupabaseConfig();

  const handleCheckConnection = async () => {
    setPinging(true);
    setPingResult(null);
    const res = await supabasePing(cfg, session);
    setPingResult({ ok: res.ok, message: res.message });
    setPinging(false);
  };

  const syncAfterLogin = async (nextSession: SupabaseSession) => {
    onSessionChange(nextSession);
    setPassword('');
    try {
      const remote = await supabasePullState(cfg, nextSession);
      if (remote?.state) {
        const validated = validateImportedState(JSON.stringify(remote.state));
        if (validated.ok) {
          replaceAllState(validated.state);
          onLastCloudSync(remote.updatedAt);
          notify('Signed in · cloud data loaded');
          return;
        }
      }
      const ts = await supabasePushState(cfg, nextSession, state);
      onLastCloudSync(ts);
      notify('Signed in · data backed up');
    } catch {
      notify('Signed in');
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMagicSent(false);
    try {
      if (method === 'magic') {
        await supabaseSendMagicLink(cfg, identifier);
        setMagicSent(true);
        notify('Magic sign-in link sent to your email');
        return;
      }

      const resolvedEmail = method === 'custom' ? handleToEmail(identifier) : identifier.trim();
      if (!resolvedEmail) {
        notify('Enter a valid username or email');
        return;
      }

      if (authMode === 'signup') {
        const res = await supabaseSignUp(cfg, resolvedEmail, password);
        if (res.needsConfirm) {
          notify(
            method === 'custom'
              ? 'Disable email confirmation in auth settings for instant Custom ID signup, or use Magic Link / Email.'
              : 'Check your email to confirm, then sign in'
          );
        } else if (res.session) {
          await syncAfterLogin(res.session);
        }
      } else {
        const nextSession = await supabaseSignIn(cfg, resolvedEmail, password);
        await syncAfterLogin(nextSession);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in failed');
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
        notify('Nothing saved in cloud yet');
        onSyncStatus('idle');
        return;
      }
      const validated = validateImportedState(JSON.stringify(remote.state));
      if (!validated.ok) {
        onSyncStatus('error');
        notify('Could not read cloud data');
        return;
      }
      replaceAllState(validated.state);
      onLastCloudSync(remote.updatedAt);
      onSyncStatus('idle');
      notify('Synced latest from cloud');
    } catch (err) {
      onSyncStatus('error');
      notify(err instanceof Error ? err.message : 'Sync failed');
    }
  };

  const handlePush = async () => {
    if (!session) return;
    onSyncStatus('syncing');
    try {
      const ts = await supabasePushState(cfg, session, state);
      onLastCloudSync(ts);
      onSyncStatus('idle');
      notify('Saved to cloud');
    } catch (err) {
      onSyncStatus('error');
      notify(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleSignOut = async () => {
    await supabaseSignOut(cfg, loadSupabaseSession());
    onSessionChange(null);
    onLastCloudSync(null);
    setPingResult(null);
    setMagicSent(false);
    notify('Signed out');
  };

  const displayIdentity = session?.user.email?.endsWith('@redemption-id.app')
    ? `@${session.user.email.replace('@redemption-id.app', '')}`
    : session?.user.email || 'Signed in';

  return (
    <section className="card-elevate space-y-4 rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[12px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
            {session ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
            Account &amp; Sync
          </div>
          <p className="text-[13px] text-[#A1A1AA]">
            {session
              ? `${displayIdentity} · auto-syncs across your devices.`
              : 'Sign in with Magic Link, Email, or Custom ID to use anywhere.'}
          </p>
          {lastCloudSync && (
            <p className="tabular text-[11.5px] text-[#71717A]">
              Last synced {new Date(lastCloudSync).toLocaleString()}
              {syncStatus === 'syncing' ? ' · Syncing…' : syncStatus === 'error' ? ' · Retry needed' : ''}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={pinging}
          onClick={handleCheckConnection}
          className="btn-ghost px-3 py-1.5 text-[12px]"
        >
          <Wifi className={`h-3.5 w-3.5 ${pinging ? 'animate-pulse' : ''}`} />
          {pinging ? 'Checking…' : 'Check Sync'}
        </button>
      </div>

      {pingResult && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
            pingResult.ok
              ? 'border-[#A9BCA9]/25 bg-[#A9BCA9]/10 text-[#C8DBC4]'
              : 'border-[#D47B7B]/25 bg-[#D47B7B]/10 text-[#E49595]'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>{pingResult.message}</span>
        </div>
      )}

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
            Save Now
          </button>
          <button
            type="button"
            disabled={syncStatus === 'syncing'}
            onClick={handlePull}
            className="btn-ghost px-3.5 py-2 text-[12.5px]"
          >
            <Download className="h-3.5 w-3.5" />
            Refresh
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
              { value: 'magic', label: 'Magic Link' },
              { value: 'email', label: 'Email' },
              { value: 'custom', label: 'Custom ID' },
            ]}
            value={method}
            onChange={(v) => {
              setMethod(v as LoginMethod);
              setMagicSent(false);
            }}
            size="sm"
            fullWidth
          />

          {method !== 'magic' && (
            <div className="flex items-center gap-2 text-[11.5px] text-[#71717A]">
              <button
                type="button"
                onClick={() => setAuthMode('signin')}
                className={authMode === 'signin' ? 'font-semibold text-[#F4F4F5]' : 'hover:text-[#D4D4D8]'}
              >
                Sign In
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={authMode === 'signup' ? 'font-semibold text-[#F4F4F5]' : 'hover:text-[#D4D4D8]'}
              >
                Create Account
              </button>
            </div>
          )}

          <div className={`grid grid-cols-1 gap-2.5 ${method === 'magic' ? '' : 'sm:grid-cols-2'}`}>
            <input
              type={method === 'custom' ? 'text' : 'email'}
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                method === 'custom'
                  ? 'Custom ID (e.g. helllord)'
                  : 'Your email address'
              }
              className="field"
            />
            {method !== 'magic' && (
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={method === 'custom' ? 'PIN / password (min 6)' : 'Password (min 6 chars)'}
                className="field"
              />
            )}
          </div>

          {magicSent && (
            <div className="flex items-center gap-2 rounded-xl border border-[#A9BCA9]/25 bg-[#A9BCA9]/10 px-3 py-2 text-[12px] text-[#C8DBC4]">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              <span>Check your inbox and tap the link to sign in automatically.</span>
            </div>
          )}

          <div className="flex items-center justify-end">
            <button type="submit" disabled={busy} className="btn-primary px-4 py-2 text-[13px]">
              {busy
                ? 'Please wait…'
                : method === 'magic'
                ? 'Send Login Link'
                : authMode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
