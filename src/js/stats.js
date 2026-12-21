import { exerciseSessions, personalRecords, workoutMinutes, workoutVolume } from './algorithm.js';
import { addDays, formatNumber, parseIsoDate, startOfWeek, toIsoDate } from './format.js';
import { canonical, t, tn } from './i18n.js';

export function setCount(workout) {
  return workout.workout_items?.length ?? 0;
}

export function workoutLoad(workout) {
  const volume = workoutVolume(workout);
  if (volume > 0) {
    return `${formatNumber(volume)} kg`;
  }
  const minutes = workoutMinutes(workout);
  return minutes > 0 ? t('unit.minutes', { n: formatNumber(minutes) }) : tn('plural.sets', setCount(workout));
}

export function weekDays(workouts, today = new Date()) {
  const start = startOfWeek(today);
  const todayIso = toIsoDate(today);
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    const iso = toIsoDate(date);
    return { date, iso, isToday: iso === todayIso, workouts: workouts.filter((workout) => workout.workout_date === iso) };
  });
}

// Филтър за списъка с тренировки (#94). Тренировките вече са заредени в браузъра,
// затова филтрираме тук: резултатът е веднага, без нова заявка към базата.
// planId: '' = всички, 'none' = без план, иначе id на плана.
export function filterWorkouts(workouts, { query = '', planId = '' } = {}) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return workouts.filter((workout) => {
    if (planId === 'none' && workout.plan_id) {
      return false;
    }
    if (planId && planId !== 'none' && workout.plan_id !== planId) {
      return false;
    }
    // Демо заглавията се превеждат при смяна на езика, затова търсим и в оригиналното (българското) заглавие:
    // търсене, въведено преди смяната, продължава да намира същите тренировки.
    const title = String(workout.title ?? '');
    const text = `${title} ${canonical(title)}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// Плановете, по които има поне една тренировка, подредени по име – за падащото меню на филтъра.
export function workoutPlans(workouts) {
  const plans = new Map();
  workouts.forEach((workout) => {
    if (workout.plan_id && !plans.has(workout.plan_id)) {
      plans.set(workout.plan_id, workout.plan?.name ?? '');
    }
  });
  return [...plans.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function groupByWeek(workouts) {
  const weeks = new Map();
  workouts.forEach((workout) => {
    const key = toIsoDate(startOfWeek(parseIsoDate(workout.workout_date)));
    if (!weeks.has(key)) {
      weeks.set(key, []);
    }
    weeks.get(key).push(workout);
  });
  return [...weeks.entries()].map(([weekStart, items]) => ({ weekStart, workouts: items }));
}

export function goalCurrentValue(goal, workoutsThisWeek, volumeThisWeek = 0, bestWeight = 0) {
  if (goal.goal_type === 'workouts_per_week') {
    return workoutsThisWeek;
  }
  if (goal.goal_type === 'weekly_volume') {
    return volumeThisWeek;
  }
  if (goal.goal_type === 'exercise_weight') {
    return bestWeight;
  }
  return null;
}

export function weeklyTarget(goals) {
  const goal = goals.find((item) => !item.completed && item.goal_type === 'workouts_per_week');
  return Math.max(1, Math.floor(Number(goal?.target_value)) || 1);
}

export function bestWeightFor(goal, workouts) {
  if (goal.goal_type !== 'exercise_weight' || !goal.exercise_id) {
    return 0;
  }
  return personalRecords(exerciseSessions(workouts, goal.exercise_id)).maxWeight?.value ?? 0;
}

export function reachedExerciseGoals(goals, workouts) {
  return goals.filter((goal) => !goal.completed && goal.goal_type === 'exercise_weight' && bestWeightFor(goal, workouts) >= Number(goal.target_value));
}

export function goalSuggestions(type, { volume = 0, record = 0 } = {}) {
  if (type === 'workouts_per_week') {
    return [2, 3, 4, 5];
  }
  if (type === 'weekly_volume') {
    return volume > 0 ? [...new Set([1.05, 1.1, 1.2].map((factor) => Math.ceil((volume * factor) / 50) * 50))] : [1000, 2000, 3000];
  }
  return type === 'exercise_weight' && record > 0 ? [2.5, 5, 10].map((step) => record + step) : [];
}

export function goalProgress(goal, workoutsThisWeek, volumeThisWeek = 0, bestWeight = 0) {
  if (goal.completed) {
    return 100;
  }
  const current = goalCurrentValue(goal, workoutsThisWeek, volumeThisWeek, bestWeight);
  const target = Number(goal.target_value);
  if (current === null || !(target > 0)) {
    return null;
  }
  return Math.min(100, Math.round((current / target) * 100));
}

function describeSet(item) {
  const parts = [];
  if (Number(item.repetitions) > 0) {
    parts.push(t('unit.reps', { n: formatNumber(item.repetitions) }));
  }
  if (Number(item.weight_kg) > 0) {
    parts.push(`@ ${formatNumber(item.weight_kg)} kg`);
  }
  if (Number(item.duration_minutes) > 0) {
    parts.push(t('unit.minutes', { n: formatNumber(item.duration_minutes) }));
  }
  return parts.join(' ') || '—';
}

export function setsSummary(sets) {
  const groups = [];
  sets.forEach((item) => {
    const text = describeSet(item);
    const last = groups.at(-1);
    if (last?.text === text) {
      last.count += 1;
    } else {
      groups.push({ text, count: 1 });
    }
  });
  return groups.map(({ text, count }) => (count > 1 ? `${count} × ${text}` : text)).join(', ');
}

export function recordValue(key, value) {
  if (key === 'maxReps') {
    return t('unit.reps', { n: formatNumber(value) });
  }
  if (key === 'minutes') {
    return t('unit.minutes', { n: formatNumber(value) });
  }
  return `${formatNumber(value)} kg`;
}

export function nextStepText(step) {
  if (!step) {
    return null;
  }
  const values = { weight: formatNumber(step.weight), reps: step.reps, minutes: step.minutes };
  if (step.kind === 'weight') {
    return { text: t('next.weight', values), why: t('next.why.weight') };
  }
  if (step.kind === 'minutes') {
    return { text: t('next.minutes', values), why: t('next.why.minutes') };
  }
  if (step.kind === 'reps') {
    return { text: t('next.reps', values), why: t('next.why.more') };
  }
  return { text: step.weight > 0 ? t('next.sameWeight', values) : t('next.reps', values), why: t('next.why.even') };
}

export function nextPlan(plans, workouts) {
  const lastDone = (plan) => (workouts ?? []).filter((workout) => workout.plan_id === plan.id).map((workout) => workout.workout_date).sort().at(-1) ?? '';
  return (plans ?? [])
    .filter((plan) => plan.plan_items.length > 0)
    .map((plan) => ({ plan, last: lastDone(plan) }))
    .sort((a, b) => a.last.localeCompare(b.last))[0] ?? null;
}
