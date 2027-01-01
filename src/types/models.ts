export type DomainSpace = 'work' | 'personal';
export type ViewSpace = 'life' | 'work' | 'personal';

export type NavTab =
  | 'overview'
  | 'today'
  | 'calendar'
  | 'goals'
  | 'habits'
  | 'projects'
  | 'finances'
  | 'logs'
  | 'reviews'
  | 'diary'
  | 'settings';

export type PriorityLevel = 'high' | 'medium' | 'low';
export type ProjectStatus = 'idea' | 'planned' | 'active' | 'on_hold' | 'done';
export type GoalStatus = 'active' | 'completed' | 'paused';
export type ReviewPeriod = 'weekly' | 'monthly' | 'yearly';
export type TransactionType = 'income' | 'expense' | 'savings';
export type LentDirection = 'lent' | 'borrowed';

export interface LentPayment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface LentEntry {
  id: string;
  space: DomainSpace;
  direction: LentDirection; // 'lent' = they owe me, 'borrowed' = I owe them
  person: string;
  amount: number;
  payments: LentPayment[];
  lentDate: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  note?: string;
  settled: boolean;
  settledAt?: string;
  createdAt: string;
}

export interface Category {
  id: string;
  label: string;
}

export interface Task {
  id: string;
  space: DomainSpace;
  title: string;
  notes?: string;
  date: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  priority: PriorityLevel;
  categoryId: string;
  projectId?: string;
  completed: boolean;
  completedAt?: string;
  isTopPriority?: boolean;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  space: DomainSpace;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  categoryId: string;
  notes?: string;
  source?: 'local' | 'gcal';
  googleEventId?: string;
  googleCalendarId?: string;
  syncedAt?: string;
  createdAt: string;
}

/**
 * Recurring fixed weekly time slot (template).
 * daysOfWeek follows JS Date.getDay(): 0 = Sun, 1 = Mon, ... 6 = Sat.
 */
export interface WeeklySlot {
  id: string;
  space: DomainSpace;
  title: string;
  daysOfWeek: number[];
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  categoryId: string;
  notes?: string;
  enabled: boolean;
  googleEventId?: string;
  googleCalendarId?: string;
  syncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Single-day override for a recurring weekly slot so the user can adjust
 * or skip a slot when planning any day prior without altering the template.
 */
export interface SlotOverride {
  id: string;
  slotId: string;
  date: string; // YYYY-MM-DD
  skipped?: boolean;
  title?: string;
  startTime?: string;
  endTime?: string;
  notes?: string;
}

export interface ResolvedSlot {
  slotId: string;
  space: DomainSpace;
  date: string;
  title: string;
  startTime: string;
  endTime: string;
  categoryId: string;
  notes?: string;
  isOverridden: boolean;
  isSkipped: boolean;
  googleEventId?: string;
  hasConflict: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
}

export interface Goal {
  id: string;
  space: DomainSpace;
  title: string;
  description?: string;
  categoryId: string;
  year: number;
  targetDate?: string;
  status: GoalStatus;
  milestones: Milestone[];
  targetValue?: number;
  currentValue?: number;
  unit?: string;
  manualProgress?: number;
  createdAt: string;
}

export interface HabitEntryLog {
  value: number;
  unit: string;
  note?: string;
  loggedAt: string;
}

export interface Habit {
  id: string;
  space: DomainSpace;
  name: string;
  categoryId: string;
  frequency: 'daily' | 'weekdays' | 'custom';
  targetDaysPerWeek: number;
  unit?: string;
  cue?: string;
  archived?: boolean;
  completedDates: string[];
  logsByDate?: Record<string, HabitEntryLog>;
  createdAt: string;
}

export interface ProjectSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Project {
  id: string;
  space: DomainSpace;
  title: string;
  description?: string;
  categoryId: string;
  status: ProjectStatus;
  deadline?: string;
  subtasks: ProjectSubtask[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Transaction {
  id: string;
  space: DomainSpace;
  type: TransactionType;
  amount: number;
  category: string;
  date: string;
  note?: string;
  recurring?: boolean;
  createdAt: string;
}

export interface FinancialGoal {
  id: string;
  space: DomainSpace;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;
  year: number;
  notes?: string;
  createdAt: string;
}

export interface DailyBodyLog {
  id: string;
  date: string;
  sleepHours?: number;
  energy?: number;
  mood?: number;
  weight?: number;
  calories?: number;
  proteinGrams?: number;
  waterLiters?: number;
  nutritionNotes?: string;
  mindsetNotes?: string;
}

export interface GymSet {
  reps: number;
  weight: number; // kg or lb per settings
}

export interface GymExerciseLog {
  id: string;
  name: string;
  sets: GymSet[];
}

export interface WorkoutLog {
  id: string;
  date: string;
  title: string;
  type: string;
  durationMinutes?: number;
  intensity?: 'easy' | 'moderate' | 'hard';
  exercises?: GymExerciseLog[];
  totalVolume?: number;
  notes?: string;
  createdAt: string;
}

export interface RunLog {
  id: string;
  date: string; // YYYY-MM-DD
  distanceKm: number;
  durationMinutes?: number;
  notes?: string;
  createdAt: string;
}

export interface GrowthLog {
  id: string;
  space: DomainSpace;
  kind: 'skill' | 'achievement' | 'experience' | 'creative';
  tag: string;
  title: string;
  date: string;
  durationMinutes?: number;
  notes?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  space: DomainSpace;
  period: ReviewPeriod;
  periodKey: string;
  wins: string;
  lessons: string;
  nextFocus: string;
  gratitudeOrNotes?: string;
  rating?: number;
  updatedAt: string;
  createdAt: string;
}

export interface GoogleCalendarSettings {
  clientId: string;
  workCalendarId: string;
  personalCalendarId: string;
  autoSync: boolean;
  pullEnabled: boolean;
  lastSyncedAt?: string;
}

export type AppTheme = 'system' | 'espresso' | 'slate' | 'obsidian' | 'paper';
export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';
export type SeasonMode = 'auto' | SeasonId;

export type WorkMode = 'office' | 'wfh' | 'leave';

export interface EndOfDayEntry {
  date: string; // YYYY-MM-DD
  things: [string, string, string];
  note?: string;
  mood?: number; // 1-5
  updatedAt: string;
}

export interface ReviveEntry {
  id: string;
  date: string; // YYYY-MM-DD protected date
  reason: string;
  usedAt: string;
}

export interface AppSettings {
  appName: string;
  subtitle: string;
  userName: string;
  currency: string;
  weightUnit: 'kg' | 'lb';
  weekStartsOn: 0 | 1;
  activeYear: number;
  accentMode: 'mono' | 'muted';
  theme: AppTheme;
  seasonMode: SeasonMode;
  runIncrementKm: number; // e.g., 0.2 km minimum progression per run
  gymIncrementWeight: number; // e.g., 2.5 kg progression when hitting reps
  quoteReminderEnabled: boolean;
  quoteReminderTime: string; // HH:mm e.g. '07:00'
  revivesUsed: number; // max 3 for 2027
  reviveHistory: ReviveEntry[];
  defaultWeekWorkMode: Record<number, WorkMode>; // 1=Mon..5=Fri
  googleCalendar: GoogleCalendarSettings;
  categories: {
    work: Category[];
    personal: Category[];
  };
  financeCategories: {
    work: { income: string[]; expense: string[] };
    personal: { income: string[]; expense: string[]; savings: string[] };
  };
  skillTags: {
    work: string[];
    personal: string[];
  };
  workoutTypes: string[];
}

export interface SpaceData {
  tasks: Task[];
  events: CalendarEvent[];
  weeklySlots: WeeklySlot[];
  slotOverrides: SlotOverride[];
  goals: Goal[];
  habits: Habit[];
  projects: Project[];
  transactions: Transaction[];
  financialGoals: FinancialGoal[];
  lentEntries: LentEntry[];
  growthLogs: GrowthLog[];
  reviews: Review[];
}

export interface PersonalExtras {
  bodyLogs: DailyBodyLog[];
  workouts: WorkoutLog[];
  runs: RunLog[];
}

export interface AppState {
  version: number;
  settings: AppSettings;
  work: SpaceData;
  personal: SpaceData & PersonalExtras;
  workModeLogs: Record<string, WorkMode>; // YYYY-MM-DD -> office | wfh | leave
  endOfDayLogs: Record<string, EndOfDayEntry>; // YYYY-MM-DD -> 3 things covered + diary note
}
