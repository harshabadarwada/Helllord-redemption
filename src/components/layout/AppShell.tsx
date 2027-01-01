import React, { useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Briefcase,
  Calendar,
  CheckSquare,
  Compass,
  FolderKanban,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Repeat,
  Settings,
  Sun,
  Target,
  User,
  Wallet,
} from 'lucide-react';
import type { AppTheme, NavTab, ViewSpace } from '../../types/models';
import { useAppStore } from '../../store/useAppStore';
import { Segmented } from '../ui/Segmented';
import { Sheet } from '../ui/Sheet';
import { AmbientCanvas } from '../ui/AmbientCanvas';

interface AppShellProps {
  space: ViewSpace;
  tab: NavTab;
  onSpaceChange: (space: ViewSpace) => void;
  onTabChange: (tab: NavTab) => void;
  onQuickAdd: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

export const AppShell: React.FC<AppShellProps> = ({
  space,
  tab,
  onSpaceChange,
  onTabChange,
  onQuickAdd,
  children,
}) => {
  const { state, getAccentColor, updateSettings } = useAppStore();
  const [moreOpen, setMoreOpen] = useState(false);

  const themeSwatches: Array<{ id: AppTheme; label: string; color: string }> = [
    { id: 'system', label: 'System Cyan', color: '#38BDF8' },
    { id: 'espresso', label: 'Warm Espresso', color: '#2B241E' },
    { id: 'slate', label: 'Twilight Slate', color: '#1E2C3E' },
    { id: 'obsidian', label: 'Obsidian Black', color: '#0B0B0E' },
    { id: 'paper', label: 'Warm Paper', color: '#EFECE5' },
  ];

  const spaceOptions: Array<{ value: ViewSpace; label: string; dotColor: string }> = [
    { value: 'life', label: 'Life', dotColor: getAccentColor('life') },
    { value: 'work', label: 'Work', dotColor: getAccentColor('work') },
    { value: 'personal', label: 'Personal', dotColor: getAccentColor('personal') },
  ];

  const domainNav: NavItem[] =
    space === 'life'
      ? [
          { id: 'overview', label: 'Status', icon: Compass },
          { id: 'diary', label: 'Diary', icon: BookOpen },
          { id: 'calendar', label: 'Calendar', icon: Calendar },
          { id: 'settings', label: 'Settings', icon: Settings },
        ]
      : [
          { id: 'today', label: 'Today', icon: Sun },
          { id: 'calendar', label: 'Calendar', icon: Calendar },
          { id: 'habits', label: 'Habits', icon: Repeat },
          { id: 'goals', label: 'Goals', icon: Target },
          { id: 'projects', label: 'Projects', icon: FolderKanban },
          { id: 'finances', label: 'Money', icon: Wallet },
          {
            id: 'logs',
            label: space === 'personal' ? 'Body & Skills' : 'Skills & Wins',
            icon: space === 'personal' ? Activity : Award,
          },
          { id: 'reviews', label: 'Reviews', icon: BookOpen },
        ];

  const accent = getAccentColor(space);

  const navigate = (next: NavTab) => {
    onTabChange(next);
    setMoreOpen(false);
  };

  return (
    <div className="relative min-h-[100dvh] bg-[#09090B] text-[#F4F4F5]">
      <AmbientCanvas accent={accent} />
      {/* Desktop Sidebar */}
      <aside className="hairline-r fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col bg-[#0B0B0E] px-4 py-6 lg:flex">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSpaceChange('life')}
          className="mb-6 flex items-center gap-3 px-2 text-left transition hover:opacity-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-white/12 bg-[#111114]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
              <circle cx="12" cy="12" r="8" stroke="#F4F4F5" strokeWidth="1.8" strokeDasharray="36 14" transform="rotate(-110 12 12)" />
              <circle cx="12" cy="12" r="3" fill={accent} />
            </svg>
          </span>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              {state.settings.appName || 'Redemption'}
            </div>
            <div className="tabular text-[11px] tracking-[0.04em] text-[#71717A]">
              {state.settings.subtitle || state.settings.activeYear}
            </div>
          </div>
        </button>

        {/* Space Switcher */}
        <div className="mb-6">
          <div className="mb-2 px-2 text-[10px] font-medium tracking-[0.08em] text-[#52525B] uppercase">
            Space
          </div>
          <Segmented
            options={spaceOptions}
            value={space}
            onChange={onSpaceChange}
            size="sm"
            fullWidth
          />
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto" aria-label="Primary navigation">
          {domainNav.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition ${
                  active
                    ? 'bg-white/[0.07] text-[#F4F4F5]'
                    : 'text-[#71717A] hover:bg-white/[0.03] hover:text-[#D4D4D8]'
                }`}
              >
                <span style={{ color: active ? accent : undefined }}>
                  <Icon className="h-[17px] w-[17px] shrink-0" />
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Quick Add + Theme Swatches */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10.5px] font-medium tracking-[0.06em] text-[#71717A] uppercase">
              Atmosphere
            </span>
            <div className="flex items-center gap-1.5">
              {themeSwatches.map((sw) => {
                const active = (state.settings.theme || 'system') === sw.id;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    title={sw.label}
                    aria-label={sw.label}
                    onClick={() => updateSettings({ theme: sw.id })}
                    className={`h-4 w-4 rounded-full border transition ${
                      active ? 'scale-115 border-white/80 ring-2 ring-white/20' : 'border-white/20 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: sw.color }}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onQuickAdd}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F4F4F5] px-3 py-2.5 text-[13.5px] font-semibold text-[#09090B] transition hover:opacity-90 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            <span>Quick Add</span>
          </button>

          {space !== 'life' && (
            <div className="hairline-t flex items-center pt-3">
              <button
                type="button"
                onClick={() => navigate('settings')}
                className={`flex w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium transition ${
                  tab === 'settings' ? 'bg-white/[0.07] text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#D4D4D8]'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Settings</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="pt-safe hairline-b sticky top-0 z-30 bg-[#09090B]/88 backdrop-blur-xl lg:hidden">
        <div className="flex items-center justify-between px-4 pt-3 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span
              className="h-2 w-2 rounded-full transition-colors duration-300"
              style={{ backgroundColor: accent }}
            />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
              {state.settings.appName || 'Redemption'}
            </span>
            <span className="tabular text-[12px] text-[#52525B]">
              {state.settings.subtitle || state.settings.activeYear}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => navigate('settings')}
              aria-label="Settings"
              className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                tab === 'settings' ? 'bg-white/10 text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#D4D4D8]'
              }`}
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
        <div className="px-4 pb-3">
          <Segmented
            options={spaceOptions}
            value={space}
            onChange={onSpaceChange}
            size="sm"
            fullWidth
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 lg:pl-[260px]">
        <div className="mx-auto min-h-[calc(100dvh-110px)] max-w-[920px] px-4 pt-6 pb-[calc(104px+var(--safe-bottom))] sm:px-6 lg:min-h-[100dvh] lg:px-10 lg:py-10">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe hairline-t fixed inset-x-0 bottom-0 z-30 bg-[#09090B]/90 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-[520px] grid-cols-5 items-center px-2 pt-2 pb-2">
          {space === 'life' ? (
            <>
              <MobileTab
                active={tab === 'overview'}
                label="Status"
                icon={<LayoutGrid className="h-5 w-5" />}
                onClick={() => navigate('overview')}
                accent={accent}
              />
              <MobileTab
                active={tab === 'diary'}
                label="Diary"
                icon={<BookOpen className="h-5 w-5" />}
                onClick={() => navigate('diary')}
                accent={accent}
              />
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onQuickAdd}
                  aria-label="Quick add"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F5] text-[#09090B] transition active:scale-92"
                >
                  <Plus className="h-5 w-5 stroke-[2.4]" />
                </button>
              </div>
              <MobileTab
                active={false}
                label="Work"
                icon={<Briefcase className="h-5 w-5" />}
                onClick={() => {
                  onSpaceChange('work');
                  navigate('today');
                }}
                accent={getAccentColor('work')}
              />
              <MobileTab
                active={false}
                label="Personal"
                icon={<User className="h-5 w-5" />}
                onClick={() => {
                  onSpaceChange('personal');
                  navigate('today');
                }}
                accent={getAccentColor('personal')}
              />
            </>
          ) : (
            <>
              <MobileTab
                active={tab === 'today'}
                label="Today"
                icon={<Sun className="h-5 w-5" />}
                onClick={() => navigate('today')}
                accent={accent}
              />
              <MobileTab
                active={tab === 'calendar'}
                label="Calendar"
                icon={<Calendar className="h-5 w-5" />}
                onClick={() => navigate('calendar')}
                accent={accent}
              />
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onQuickAdd}
                  aria-label="Quick add"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F5] text-[#09090B] transition active:scale-92"
                >
                  <Plus className="h-5 w-5 stroke-[2.4]" />
                </button>
              </div>
              <MobileTab
                active={tab === 'habits'}
                label="Habits"
                icon={<CheckSquare className="h-5 w-5" />}
                onClick={() => navigate('habits')}
                accent={accent}
              />
              <MobileTab
                active={['goals', 'projects', 'finances', 'logs', 'reviews'].includes(tab)}
                label="More"
                icon={<MoreHorizontal className="h-5 w-5" />}
                onClick={() => setMoreOpen(true)}
                accent={accent}
              />
            </>
          )}
        </div>
      </nav>

      {/* Mobile "More" Sheet for Work/Personal */}
      <Sheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={space === 'work' ? 'Work Space' : 'Personal Space'}
        subtitle="Navigate modules"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { id: 'goals' as NavTab, label: 'Goals', desc: 'Milestones & targets', icon: Target },
            { id: 'projects' as NavTab, label: 'Projects', desc: 'Status & deadlines', icon: FolderKanban },
            { id: 'finances' as NavTab, label: 'Money', desc: 'Spent & received', icon: Wallet },
            {
              id: 'logs' as NavTab,
              label: space === 'personal' ? 'Body & Skills' : 'Skills & Wins',
              desc: space === 'personal' ? 'Fitness, sleep & learning' : 'Growth & achievements',
              icon: space === 'personal' ? Activity : Award,
            },
            { id: 'reviews' as NavTab, label: 'Reviews', desc: 'Weekly, monthly, yearly', icon: BookOpen },
            { id: 'settings' as NavTab, label: 'Settings', desc: 'Preferences & backups', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-white/18 bg-[#18181D]'
                    : 'border-white/7 bg-[#141418] hover:border-white/14'
                }`}
              >
                <span style={{ color: active ? accent : '#A1A1AA' }}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="mt-3 text-[14px] font-medium text-[#F4F4F5]">{item.label}</span>
                <span className="mt-0.5 text-[11.5px] text-[#71717A]">{item.desc}</span>
              </button>
            );
          })}
        </div>
      </Sheet>
    </div>
  );
};

interface MobileTabProps {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  accent: string;
  onClick: () => void;
}

const MobileTab: React.FC<MobileTabProps> = ({ active, label, icon, accent, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex flex-col items-center justify-center gap-1 py-1 transition active:scale-95"
  >
    <span style={{ color: active ? accent : '#71717A' }}>{icon}</span>
    <span
      className={`text-[10px] font-medium tracking-[0.01em] ${
        active ? 'text-[#F4F4F5]' : 'text-[#71717A]'
      }`}
    >
      {label}
    </span>
  </button>
);
