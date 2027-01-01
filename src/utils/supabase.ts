import type { AppState } from '../types/models';

const SESSION_KEY = 'redemption_supabase_session_v1';
const CONFIG_KEY = 'redemption_supabase_config_v1';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // unix ms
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

  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: normalizeUrl(parsed.url || envUrl),
        anonKey: (parsed.anonKey || envKey).trim(),
      };
    }
  } catch {
    // ignore
  }
  return { url: normalizeUrl(envUrl), anonKey: envKey.trim() };
}

export function saveSupabaseConfig(cfg: SupabaseConfig) {
  try {
    localStorage.setItem(
      CONFIG_KEY,
      JSON.stringify({ url: normalizeUrl(cfg.url), anonKey: cfg.anonKey.trim() })
    );
  } catch {
    // ignore
  }
}

export function isSupabaseConfigured(cfg: SupabaseConfig): boolean {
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
    throw new Error(`Cloud pull failed (${res.status}): ${errText.slice(0, 120)}`);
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
    throw new Error(`Cloud sync failed (${res.status}): ${errText.slice(0, 120)}`);
  }
  return nowIso;
}
