import type { AppState, SpaceData } from '../types/models';

export const SCHEMA_VERSION = 7;
export const MAX_REVIVES = 3;

export function createEmptySpaceData(): SpaceData {
  return {
    tasks: [],
    events: [],
    weeklySlots: [],
    slotOverrides: [],
    goals: [],
    habits: [],
    projects: [],
    transactions: [],
    financialGoals: [],
    lentEntries: [],
    growthLogs: [],
    reviews: [],
  };
}

/**
 * Strictly clean default state.
 * Zero invented historical data, zero fake goals, zero fake streaks.
 * Only structural editable taxonomy labels are provided so the user can start logging immediately.
 */
export function createInitialState(): AppState {
  return {
    version: SCHEMA_VERSION,
    settings: {
      appName: 'Redemption',
      subtitle: '2027',
      userName: '',
      currency: '₹',
      weightUnit: 'kg',
      weekStartsOn: 1,
      activeYear: 2027,
      accentMode: 'muted',
      theme: 'system',
      seasonMode: 'auto',
      runIncrementKm: 0.2,
      gymIncrementWeight: 2.5,
      quoteReminderEnabled: false,
      quoteReminderTime: '07:00',
      revivesUsed: 0,
      reviveHistory: [],
      defaultWeekWorkMode: { 1: 'office', 2: 'office', 3: 'office', 4: 'wfh', 5: 'wfh' },
      googleCalendar: {
        clientId: '',
        workCalendarId: 'primary',
        personalCalendarId: 'primary',
        autoSync: true,
        pullEnabled: true,
      },
      categories: {
        work: [
          { id: 'w-career', label: 'Job & Career' },
          { id: 'w-projects', label: 'Projects & Ventures' },
          { id: 'w-daily', label: 'Operations & Tasks' },
          { id: 'w-skills', label: 'Skills & Learning' },
          { id: 'w-finance', label: 'Income & Finance' },
        ],
        personal: [
          { id: 'p-fitness', label: 'Fitness & Nutrition' },
          { id: 'p-health', label: 'Health & Sleep' },
          { id: 'p-finance', label: 'Finances & Savings' },
          { id: 'p-creative', label: 'Content & Creative' },
          { id: 'p-learning', label: 'Learning' },
          { id: 'p-family', label: 'Family & Experiences' },
          { id: 'p-mindset', label: 'Mindset & Discipline' },
        ],
      },
      financeCategories: {
        work: {
          income: ['Salary', 'Freelance', 'Business Revenue', 'Bonus', 'Consulting', 'Other'],
          expense: ['Software & Tools', 'Hardware', 'Education', 'Travel', 'Marketing', 'Taxes', 'Other'],
        },
        personal: {
          income: ['Allowance / Transfer', 'Side Income', 'Gift', 'Refund', 'Other'],
          expense: ['Food & Nutrition', 'Fitness', 'Housing', 'Transport', 'Health', 'Tech & Gear', 'Learning', 'Experiences', 'Shopping', 'Other'],
          savings: ['Emergency Fund', 'Investments', 'Goals / Purchases', 'Cash Reserve'],
        },
      },
      skillTags: {
        work: ['Engineering', 'Leadership', 'Product', 'Communication'],
        personal: ['Editing', 'Cinematography', 'Guitar', 'Cybersecurity', 'Reading', 'Writing'],
      },
      workoutTypes: ['Gym', 'Running', 'Strength', 'Cardio', 'Mobility', 'Sport'],
    },
    work: createEmptySpaceData(),
    personal: {
      ...createEmptySpaceData(),
      bodyLogs: [],
      workouts: [],
      runs: [],
    },
    workModeLogs: {},
    endOfDayLogs: {},
  };
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
