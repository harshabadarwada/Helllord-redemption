import React, { useEffect, useRef, useState } from 'react';
import type { NavTab, ViewSpace } from './types/models';
import { AppStoreProvider, useAppStore } from './store/useAppStore';
import {
  consumeMagicLinkHash,
  isSupabaseConfigured,
  loadSupabaseConfig,
  loadSupabaseSession,
  supabasePushState,
  type SupabaseSession,
} from './utils/supabase';
import { getSeasonPalette } from './utils/seasons';
import { getDailyQuote } from './data/quotes365';
import { getDayOfYear, toDateKey } from './utils/dates';
import { AppShell } from './components/layout/AppShell';
import { QuickAddSheet } from './components/layout/QuickAddSheet';
import { Toast } from './components/ui/Toast';
import { StatusDashboardView } from './components/views/StatusDashboardView';
import { DiaryView } from './components/views/DiaryView';
import { TodayView } from './components/views/TodayView';
import { CalendarView } from './components/views/CalendarView';
import { GoalsView } from './components/views/GoalsView';
import { HabitsView } from './components/views/HabitsView';
import { ProjectsView } from './components/views/ProjectsView';
import { FinancesView } from './components/views/FinancesView';
import { LogsView } from './components/views/LogsView';
import { ReviewsView } from './components/views/ReviewsView';
import { SettingsView } from './components/views/SettingsView';

const LAST_ROUTE_KEY = 'redemption_2027_route';

function AppInner() {
  const { state } = useAppStore();

  const [space, setSpace] = useState<ViewSpace>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_ROUTE_KEY) || '{}');
      if (saved.space === 'life' || saved.space === 'work' || saved.space === 'personal') {
        return saved.space;
      }
    } catch {
      // ignore
    }
    return 'life';
  });

  const [tab, setTab] = useState<NavTab>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_ROUTE_KEY) || '{}');
      if (saved.tab) return saved.tab as NavTab;
    } catch {
      // ignore
    }
    return 'overview';
  });

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickDate, setQuickDate] = useState<string | undefined>(undefined);
  const [quickKind, setQuickKind] = useState<'task' | 'event'>('task');

  // Optional Supabase cloud sync session + debounced background auto-push
  const [supabaseSession, setSupabaseSession] = useState<SupabaseSession | null>(() => loadSupabaseSession());
  const [lastCloudSync, setLastCloudSync] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');
  const firstRenderRef = useRef(true);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }
    if (!supabaseSession) return;
    const cfg = loadSupabaseConfig();
    if (!isSupabaseConfigured(cfg)) return;

    const timer = window.setTimeout(() => {
      setSyncStatus('syncing');
      supabasePushState(cfg, supabaseSession, state)
        .then((ts) => {
          setLastCloudSync(ts);
          setSyncStatus('idle');
        })
        .catch(() => setSyncStatus('error'));
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [state, supabaseSession]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_ROUTE_KEY, JSON.stringify({ space, tab }));
    } catch {
      // ignore
    }
  }, [space, tab]);

  // Update document title & theme dynamically from customized settings
  useEffect(() => {
    document.title = `${state.settings.appName || 'Redemption'} · ${state.settings.subtitle || state.settings.activeYear}`;
  }, [state.settings.appName, state.settings.subtitle, state.settings.activeYear]);

  useEffect(() => {
    const theme = state.settings.theme || 'system';
    const root = document.documentElement;
    root.dataset.theme = theme;
    const season = getSeasonPalette(state.settings.seasonMode);

    if (theme === 'system') {
      root.style.setProperty('--accent-life', season.accent);
      root.style.setProperty('--accent-personal', season.accent);
      root.style.setProperty('--accent-work', season.workAccent);
      root.style.setProperty('--btn-bg', season.accent);
      root.style.setProperty('--border', `color-mix(in srgb, ${season.accent} 24%, transparent)`);
      root.style.setProperty('--border-strong', `color-mix(in srgb, ${season.accent} 52%, transparent)`);
    } else {
      root.style.removeProperty('--accent-life');
      root.style.removeProperty('--accent-personal');
      root.style.removeProperty('--accent-work');
      root.style.removeProperty('--btn-bg');
      root.style.removeProperty('--border');
      root.style.removeProperty('--border-strong');
    }

    const themeColors: Record<string, string> = {
      system: '#040812',
      espresso: '#131110',
      slate: '#0F141B',
      obsidian: '#09090B',
      paper: '#F6F4EF',
    };
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', themeColors[theme] || '#040812');
  }, [state.settings.theme, state.settings.seasonMode]);

  // Capture magic-link email login tokens returned in the URL hash
  useEffect(() => {
    const cfg = loadSupabaseConfig();
    consumeMagicLinkHash(cfg).then((next) => {
      if (next) setSupabaseSession(next);
    });
  }, []);

  // In-app morning quote notification (fires once per day at/after chosen reminder time)
  useEffect(() => {
    if (!state.settings.quoteReminderEnabled) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    const checkReminder = () => {
      const today = toDateKey();
      const sentKey = `redemption_quote_notified_${today}`;
      if (localStorage.getItem(sentKey)) return;
      const [rh, rm] = (state.settings.quoteReminderTime || '07:00').split(':').map(Number);
      const now = new Date();
      if (now.getHours() > (rh || 7) || (now.getHours() === (rh || 7) && now.getMinutes() >= (rm || 0))) {
        const q = getDailyQuote(getDayOfYear(today));
        try {
          new Notification(`Day ${q.day}/365 · Morning Quote`, { body: q.text });
          localStorage.setItem(sentKey, '1');
        } catch {
          // ignore
        }
      }
    };
    checkReminder();
    const id = window.setInterval(checkReminder, 60_000);
    return () => window.clearInterval(id);
  }, [state.settings.quoteReminderEnabled, state.settings.quoteReminderTime]);

  // Keyboard shortcut: Cmd/Ctrl + K opens Quick Add
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickDate(undefined);
        setQuickKind('task');
        setQuickOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleSpaceChange = (next: ViewSpace) => {
    setSpace(next);
    if (next === 'life') {
      if (!['overview', 'diary', 'calendar', 'settings'].includes(tab)) {
        setTab('overview');
      }
    } else if (tab === 'overview') {
      setTab('today');
    }
  };

  const handleNavigate = (nextSpace: ViewSpace, nextTab: NavTab) => {
    setSpace(nextSpace);
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openQuickForDate = (dateKey: string, kind: 'task' | 'event') => {
    setQuickDate(dateKey);
    setQuickKind(kind);
    setQuickOpen(true);
  };

  const renderContent = () => {
    if (tab === 'settings') {
      return (
        <SettingsView
          supabaseSession={supabaseSession}
          onSupabaseSessionChange={setSupabaseSession}
          lastCloudSync={lastCloudSync}
          onLastCloudSync={setLastCloudSync}
          syncStatus={syncStatus}
          onSyncStatus={setSyncStatus}
        />
      );
    }
    if (tab === 'diary') return <DiaryView />;
    if (tab === 'calendar') {
      return <CalendarView space={space} onQuickAddForDate={openQuickForDate} />;
    }

    if (space === 'life') {
      return (
        <StatusDashboardView
          onNavigate={handleNavigate}
          onQuickAdd={() => {
            setQuickDate(undefined);
            setQuickKind('task');
            setQuickOpen(true);
          }}
        />
      );
    }

    switch (tab) {
      case 'today':
        return <TodayView key={space} space={space} onNavigateTab={setTab} />;
      case 'goals':
        return <GoalsView key={space} space={space} />;
      case 'habits':
        return <HabitsView key={space} space={space} />;
      case 'projects':
        return <ProjectsView key={space} space={space} />;
      case 'finances':
        return <FinancesView key={space} space={space} />;
      case 'logs':
        return <LogsView key={space} space={space} />;
      case 'reviews':
        return <ReviewsView key={space} space={space} />;
      default:
        return <TodayView key={space} space={space} onNavigateTab={setTab} />;
    }
  };

  return (
    <>
      <AppShell
        space={space}
        tab={tab}
        onSpaceChange={handleSpaceChange}
        onTabChange={(next) => {
          setTab(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onQuickAdd={() => {
          setQuickDate(undefined);
          setQuickKind('task');
          setQuickOpen(true);
        }}
      >
        {renderContent()}
      </AppShell>

      <QuickAddSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        activeSpace={space}
        defaultDate={quickDate}
        defaultKind={quickKind}
      />

      <Toast />
    </>
  );
}

export function App() {
  return (
    <AppStoreProvider>
      <AppInner />
    </AppStoreProvider>
  );
}

export default App;
