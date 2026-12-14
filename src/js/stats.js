import { workoutMinutes, workoutVolume } from './algorithm.js';
import { addDays, formatNumber, parseIsoDate, startOfWeek, toIsoDate } from './format.js';
import { t, tn } from './i18n.js';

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

export function goalCurrentValue(goal, workoutsThisWeek, volumeThisWeek = 0) {
  if (goal.goal_type === 'workouts_per_week') {
    return workoutsThisWeek;
  }
  if (goal.goal_type === 'weekly_volume') {
    return volumeThisWeek;
  }
  return null;
}

export function goalProgress(goal, workoutsThisWeek, volumeThisWeek = 0) {
  if (goal.completed) {
    return 100;
  }
  const current = goalCurrentValue(goal, workoutsThisWeek, volumeThisWeek);
  const target = Number(goal.target_value);
  if (current === null || !(target > 0)) {
    return null;
  }
  return Math.min(100, Math.round((current / target) * 100));
}
