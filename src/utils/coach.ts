import type { Habit, HabitEntryLog } from '../types/models';

export type CoachTier = 'first' | 'beat' | 'matched' | 'lower';

export interface ActivityMetricSpec {
  unit: string;
  question: string;
  placeholder: string;
  step: number;
  defaultValue: number;
  improvementStep: number;
  tipsLower: string[];
  tipsBeat: string[];
}

export interface CoachFeedback {
  tier: CoachTier;
  headline: string;
  message: string;
  suggestion: string;
  lastValue: number | null;
  nextTarget: number;
  unit: string;
}

export function inferHabitMetric(habit: Pick<Habit, 'name' | 'unit'>): ActivityMetricSpec {
  const n = habit.name.toLowerCase();

  if (habit.unit === 'km' || /run|jog|sprint|walk|cycling|cycle|swim/.test(n)) {
    return {
      unit: 'km',
      question: `How far did you ${n.includes('walk') ? 'walk' : n.includes('cycl') ? 'ride' : 'run'}?`,
      placeholder: 'e.g. 1.2',
      step: 0.1,
      defaultValue: 1.0,
      improvementStep: 0.2,
      tipsLower: [
        'Start 20% slower for the first 3 minutes so you finish stronger.',
        'Lock shoes & clothes beside your bed tonight to cut friction.',
        'Keep the floor: even a steady jog-walk beats dropping the habit.',
      ],
      tipsBeat: [
        'Hold this new floor on your next run — never step backward.',
        'Keep breathing rhythmic (3 steps in, 2 steps out) to grow endurance.',
      ],
    };
  }

  if (habit.unit === 'pages' || /read|book|chapter/.test(n)) {
    return {
      unit: 'pages',
      question: 'How many pages did you read?',
      placeholder: 'e.g. 15',
      step: 1,
      defaultValue: 10,
      improvementStep: 5,
      tipsLower: [
        'Leave the book on your pillow and put your phone across the room.',
        'Read right after waking up for 10 calm minutes.',
      ],
      tipsBeat: [
        'Jot one single takeaway into your Personal Diary tonight.',
        'Bump your floor gently — consistency beats binge reading.',
      ],
    };
  }

  if (habit.unit === 'hours' || /sleep|rest/.test(n)) {
    return {
      unit: 'h',
      question: 'How many hours did you sleep?',
      placeholder: 'e.g. 7.5',
      step: 0.25,
      defaultValue: 7.5,
      improvementStep: 0.5,
      tipsLower: [
        'Set a wind-down alarm 45 minutes earlier tonight.',
        'Drop bright screens 30 minutes before bed to protect deep sleep.',
      ],
      tipsBeat: [
        'Great recovery — watch how sharper your focus and gym strength feel today.',
      ],
    };
  }

  if (habit.unit === 'L' || /water|hydrat/.test(n)) {
    return {
      unit: 'L',
      question: 'How much water did you drink?',
      placeholder: 'e.g. 2.5',
      step: 0.25,
      defaultValue: 2.5,
      improvementStep: 0.5,
      tipsLower: [
        'Drink 500 ml immediately after waking before coffee or phone.',
        'Keep a full bottle right beside your workspace.',
      ],
      tipsBeat: [
        'Hydration locked in — steady energy and clearer skin follow.',
      ],
    };
  }

  if (/gym|workout|lift|strength|calisthenics/.test(n)) {
    return {
      unit: 'min',
      question: 'How long did you train at the gym?',
      placeholder: 'e.g. 45',
      step: 5,
      defaultValue: 45,
      improvementStep: 5,
      tipsLower: [
        'Short session still protects the identity — never miss twice.',
        'Use Gym Progressive Overload in Body & Skills to add +1 rep next time.',
      ],
      tipsBeat: [
        'Strong output! Prioritize protein & 7.5h sleep to lock in gains.',
      ],
    };
  }

  if (/edit|cinema|video|film|camera|color|shoot/.test(n)) {
    return {
      unit: 'min',
      question: `How many minutes did you spend on ${habit.name}?`,
      placeholder: 'e.g. 45',
      step: 5,
      defaultValue: 30,
      improvementStep: 10,
      tipsLower: [
        'Open the project file and commit to just 15 uninterrupted minutes first.',
        'Batch one small cut or framing study instead of chasing perfection.',
      ],
      tipsBeat: [
        'Sharp creative momentum — save a screenshot or note in your Diary.',
      ],
    };
  }

  if (/guitar|music|chord|cyber|security|hack|code|study|skill/.test(n)) {
    return {
      unit: 'min',
      question: `How many focused minutes on ${habit.name}?`,
      placeholder: 'e.g. 30',
      step: 5,
      defaultValue: 30,
      improvementStep: 10,
      tipsLower: [
        'Isolate one tiny drill (one chord switch or one lab challenge) tomorrow.',
        'Silence notifications for the full block so 20 min hits like 60.',
      ],
      tipsBeat: [
        'Compounding skill time — write one line about what clicked today.',
      ],
    };
  }

  return {
    unit: habit.unit || 'min',
    question: `How much time / effort went into ${habit.name}?`,
    placeholder: 'e.g. 30',
    step: 5,
    defaultValue: 20,
    improvementStep: 5,
    tipsLower: [
      'A smaller rep still keeps the streak alive — bounce back stronger tomorrow.',
      'Shrink the starting step so tomorrow takes zero willpower to begin.',
    ],
    tipsBeat: [
      'You raised the bar. Keep protecting your new baseline.',
    ],
  };
}

export function getLastHabitLog(
  habit: Habit,
  excludeDateKey?: string
): { date: string; log: HabitEntryLog } | null {
  const entries = Object.entries(habit.logsByDate || {})
    .filter(([d]) => d !== excludeDateKey)
    .sort((a, b) => b[0].localeCompare(a[0]));
  if (entries.length === 0) return null;
  return { date: entries[0][0], log: entries[0][1] };
}

export function roundClean(n: number): number {
  return Math.round(n * 100) / 100;
}

export function evaluateActivityCoach(
  name: string,
  enteredValue: number,
  lastValue: number | null,
  spec: ActivityMetricSpec
): CoachFeedback {
  const cleanVal = roundClean(enteredValue);
  const pick = (arr: string[]) => arr[Math.abs(Math.round(cleanVal * 10)) % arr.length];

  if (lastValue === null || lastValue <= 0) {
    const nextTarget = roundClean(cleanVal + spec.improvementStep);
    return {
      tier: 'first',
      headline: 'BASELINE LOCKED',
      message: `First real log for ${name}: ${cleanVal} ${spec.unit}. Day 1 proof beats every plan.`,
      suggestion: `Next target: hit at least ${nextTarget} ${spec.unit} (+${spec.improvementStep} ${spec.unit}) — no decrease!`,
      lastValue: null,
      nextTarget,
      unit: spec.unit,
    };
  }

  const diff = roundClean(cleanVal - lastValue);
  const nextTarget = roundClean(Math.max(cleanVal, lastValue) + spec.improvementStep);

  if (cleanVal > lastValue) {
    return {
      tier: 'beat',
      headline: `LEVEL UP (+${diff} ${spec.unit})`,
      message: `You beat your last ${name} (${lastValue} ${spec.unit}) with ${cleanVal} ${spec.unit}!`,
      suggestion: `${pick(spec.tipsBeat)} Next target: ${nextTarget} ${spec.unit}.`,
      lastValue,
      nextTarget,
      unit: spec.unit,
    };
  }

  if (cleanVal === lastValue) {
    return {
      tier: 'matched',
      headline: 'FLOOR HELD',
      message: `Solid consistency — matched ${cleanVal} ${spec.unit} cleanly.`,
      suggestion: `Tomorrow, push just +${spec.improvementStep} ${spec.unit} to reach ${nextTarget} ${spec.unit}.`,
      lastValue,
      nextTarget,
      unit: spec.unit,
    };
  }

  const gap = roundClean(lastValue - cleanVal);
  return {
    tier: 'lower',
    headline: `KEEP GOING (-${gap} ${spec.unit})`,
    message: `You still showed up! ${cleanVal} ${spec.unit} is below your ${lastValue} ${spec.unit} floor — zero shame, recovery happens.`,
    suggestion: `${pick(spec.tipsLower)} Next time aim back for ${lastValue}–${nextTarget} ${spec.unit}.`,
    lastValue,
    nextTarget: lastValue,
    unit: spec.unit,
  };
}
