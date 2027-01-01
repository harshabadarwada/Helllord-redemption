import type { AppState } from '../types/models';

const SESSION_KEY = 'redemption_cloud_session_v1';

// Public browser-safe defaults protected strictly by Row Level Security (RLS).
// Environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) override these when set.
const DEFAULT_CLOUD_URL = 'https://sgfhlzlswhtwfrzvhyat.supabase.co';
const DEFAULT_CLOUD_KEY = 'sb_publishable_zbUhR1lqtb1rsMBYKoY_Ww_TDYWd3B2';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: {
    id: string;
    email?: string;
  };
}

function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function loadSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  return {
    url: normalizeUrl(envUrl || DEFAULT_CLOUD_URL),
    anonKey: (envKey || DEFAULT_CLOUD_KEY).trim(),
  };
}

export function isSupabaseConfigured(cfg: SupabaseConfig = loadSupabaseConfig()): boolean {
  return Boolean(cfg.url.startsWith('https://') && cfg.anonKey.length > 20);
}

export function loadSupabaseSession(): SupabaseSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseSession;
    if (!parsed.access_token || !parsed.user?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(session: SupabaseSession | null) {
  try {
    if (!session) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

interface AuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id: string; email?: string };
  msg?: string;
  error_description?: string;
  error?: string;
}

function toSession(data: AuthResponse): SupabaseSession {
  if (!data.access_token || !data.refresh_token || !data.user?.id) {
    throw new Error(data.error_description || data.msg || data.error || 'Authentication failed.');
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in ?? 3600) * 1000,
    user: { id: data.user.id, email: data.user.email },
  };
}

export function handleToEmail(handle: string): string {
  const clean = handle.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!clean) return '';
  return clean.includes('@') ? clean : `${clean}@redemption-id.app`;
}

export async function supabaseSendMagicLink(
  cfg: SupabaseConfig,
  email: string
): Promise<void> {
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const res = await fetch(`${normalizeUrl(cfg.url)}/auth/v1/otp`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: email.trim(),
      create_user: true,
      email_redirect_to: redirectTo,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as AuthResponse;
    throw new Error(data.error_description || data.msg || data.error || 'Could not send sign-in link.');
  }
}

/**
 * Captures session tokens from URL hash after returning from an email magic link.
 */
export async function consumeMagicLinkHash(cfg: SupabaseConfig): Promise<SupabaseSession | null> {
  if (typeof window === 'undefined' || !window.location.hash.includes('access_token=')) {
    return null;
  }
  const params = new URLSearchParams(window.location.hash.slice(1));
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  const expires_in = Number(params.get('expires_in') || 3600);
  if (!access_token || !refresh_token) return null;

  try {
    const userRes = await fetch(`${normalizeUrl(cfg.url)}/auth/v1/user`, {
      headers: { apikey: cfg.anonKey, Authorization: `Bearer ${access_token}` },
    });
    if (!userRes.ok) return null;
    const user = (await userRes.json()) as { id: string; email?: string };
    const session: SupabaseSession = {
      access_token,
      refresh_token,
      expires_at: Date.now() + expires_in * 1000,
      user: { id: user.id, email: user.email },
    };
    saveSession(session);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return session;
  } catch {
    return null;
  }
}

export async function supabaseSignUp(
  cfg: SupabaseConfig,
  email: string,
  password: string
): Promise<{ session: SupabaseSession | null; needsConfirm: boolean }> {
  const res = await fetch(`${normalizeUrl(cfg.url)}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = (await res.json()) as AuthResponse;
  if (!res.ok) {
    throw new Error(data.error_description || data.msg || data.error || 'Sign-up failed.');
  }
  if (data.access_token && data.user?.id) {
    const session = toSession(data);
    saveSession(session);
    return { session, needsConfirm: false };
  }
  return { session: null, needsConfirm: true };
}

export async function supabaseSignIn(
  cfg: SupabaseConfig,
  email: string,
  password: string
): Promise<SupabaseSession> {
  const res = await fetch(`${normalizeUrl(cfg.url)}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const data = (await res.json()) as AuthResponse;
  if (!res.ok) {
    throw new Error(data.error_description || data.msg || data.error || 'Invalid email or password.');
  }
  const session = toSession(data);
  saveSession(session);
  return session;
}

export async function supabaseRefreshSession(
  cfg: SupabaseConfig,
  session: SupabaseSession
): Promise<SupabaseSession> {
  if (session.expires_at > Date.now() + 60_000) return session;
  const res = await fetch(`${normalizeUrl(cfg.url)}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  });
  const data = (await res.json()) as AuthResponse;
  if (!res.ok) {
    saveSession(null);
    throw new Error('Session expired. Please sign in again.');
  }
  const next = toSession(data);
  saveSession(next);
  return next;
}

export async function supabaseSignOut(cfg: SupabaseConfig, session: SupabaseSession | null) {
  if (session && isSupabaseConfigured(cfg)) {
    await fetch(`${normalizeUrl(cfg.url)}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
    }).catch(() => {});
  }
  saveSession(null);
}

/**
 * Live connection health check — confirms cloud endpoint and table access.
 */
export async function supabasePing(
  cfg: SupabaseConfig,
  session: SupabaseSession | null
): Promise<{ ok: boolean; latencyMs: number; hasRow?: boolean; message: string }> {
  const start = performance.now();
  try {
    if (session) {
      const active = await supabaseRefreshSession(cfg, session);
      const res = await fetch(
        `${normalizeUrl(cfg.url)}/rest/v1/redemption_state?user_id=eq.${encodeURIComponent(active.user.id)}&select=updated_at`,
        {
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${active.access_token}`,
          },
        }
      );
      const ms = Math.round(performance.now() - start);
      if (!res.ok) return { ok: false, latencyMs: ms, message: `Database responded with ${res.status}` };
      const rows = (await res.json()) as Array<{ updated_at: string }>;
      return {
        ok: true,
        latencyMs: ms,
        hasRow: rows.length > 0,
        message: rows.length > 0 ? `Connected (${ms}ms) · backup found` : `Connected (${ms}ms) · ready to save`,
      };
    }
    const res = await fetch(`${normalizeUrl(cfg.url)}/auth/v1/health`, {
      headers: { apikey: cfg.anonKey },
    });
    const ms = Math.round(performance.now() - start);
    if (!res.ok) return { ok: false, latencyMs: ms, message: `Cloud unreachable (${res.status})` };
    return { ok: true, latencyMs: ms, message: `Cloud online (${ms}ms) · sign in to sync` };
  } catch {
    return { ok: false, latencyMs: Math.round(performance.now() - start), message: 'Offline or blocked network' };
  }
}

export async function supabasePullState(
  cfg: SupabaseConfig,
  session: SupabaseSession
): Promise<{ state: AppState; updatedAt: string } | null> {
  const active = await supabaseRefreshSession(cfg, session);
  const url =
    `${normalizeUrl(cfg.url)}/rest/v1/redemption_state` +
    `?user_id=eq.${encodeURIComponent(active.user.id)}&select=state,updated_at`;
  const res = await fetch(url, {
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${active.access_token}`,
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sync failed (${res.status}): ${errText.slice(0, 120)}`);
  }
  const rows = (await res.json()) as Array<{ state: AppState; updated_at: string }>;
  if (!rows || rows.length === 0) return null;
  return { state: rows[0].state, updatedAt: rows[0].updated_at };
}

export async function supabasePushState(
  cfg: SupabaseConfig,
  session: SupabaseSession,
  state: AppState
): Promise<string> {
  const active = await supabaseRefreshSession(cfg, session);
  const nowIso = new Date().toISOString();
  const res = await fetch(`${normalizeUrl(cfg.url)}/rest/v1/redemption_state?on_conflict=user_id`, {
    method: 'POST',
    headers: {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${active.access_token}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      user_id: active.user.id,
      state,
      updated_at: nowIso,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Save failed (${res.status}): ${errText.slice(0, 120)}`);
  }
  return nowIso;
}
