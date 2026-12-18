// Алгоритъм за тренировъчно натоварване и седмичен прогрес (Issue #37).
//
// Вход:   масив от тренировки { workout_date: 'YYYY-MM-DD', workout_items: [{ repetitions, weight_kg, duration_minutes }] }
//         и днешна дата (по подразбиране – сега).
// Стъпки: 1. Обемът на една серия е повторения × тежест (kg), само ако и двете са положителни числа.
//         2. Серии без тежест (лицеви опори, бягане) дават обем 0, а продължителността им се събира отделно в минути.
//         3. Всяка тренировка се слага в календарната седмица (понеделник–неделя), в която е датата ѝ.
//         4. За всяка седмица се сумират брой тренировки, серии, обем и минути.
//         5. Предходната седмица се брои само до същия ден, до който има данни за текущата.
//            Промяната е ((текущ − предходен) / предходен) × 100, закръглена до 0,1.
//            При предходен обем 0 няма база за сравнение и промяната е null (без деление на нула).
// Изход:  седмици { weekStart, workouts, sets, volume, minutes } и обобщение { current, previous, baseline, change, trend }.
// Гранични случаи: празен масив, тренировка без серии, липсваща/отрицателна/нечислова стойност,
//         дробна тежест (27,5 kg), бъдещи и много стари дати (не влизат в нито една седмица).
// Сложност: O(n + w) време и O(w) памет, където n е броят серии, а w – броят седмици.
//         Всяка серия се обхожда точно веднъж, а седмицата се намира с аритметика, без търсене.

import { addDays, parseIsoDate, startOfWeek, toIsoDate } from './format.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function positive(value) {
  if (value === null || value === undefined || value === '') {
    return 0;
  }
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function setVolume(item) {
  return round(positive(item?.repetitions) * positive(item?.weight_kg));
}

export function workoutVolume(workout) {
  return round((workout?.workout_items ?? []).reduce((sum, item) => sum + setVolume(item), 0));
}

export function workoutMinutes(workout) {
  return (workout?.workout_items ?? []).reduce((sum, item) => sum + positive(item.duration_minutes), 0);
}

function weekIndex(firstStart, date) {
  return Math.round((startOfWeek(date) - firstStart) / (7 * DAY_MS));
}

export function weeklyLoad(workouts, weeks = 8, today = new Date()) {
  const count = Math.max(1, Math.floor(weeks));
  const firstStart = addDays(startOfWeek(today), -7 * (count - 1));
  const buckets = Array.from({ length: count }, (_, index) => ({
    weekStart: toIsoDate(addDays(firstStart, 7 * index)),
    workouts: 0,
    sets: 0,
    volume: 0,
    minutes: 0
  }));

  (workouts ?? []).forEach((workout) => {
    const bucket = buckets[weekIndex(firstStart, parseIsoDate(workout.workout_date))];
    if (!bucket) {
      return;
    }
    const items = workout.workout_items ?? [];
    bucket.workouts += 1;
    bucket.sets += items.length;
    bucket.volume = round(bucket.volume + workoutVolume(workout));
    bucket.minutes += workoutMinutes(workout);
  });

  return buckets;
}

export function percentChange(current, previous) {
  if (!(previous > 0)) {
    return null;
  }
  return round(((current - previous) / previous) * 100, 1);
}

export function trend(change) {
  if (change === null) {
    return 'none';
  }
  if (change > 0) {
    return 'up';
  }
  if (change < 0) {
    return 'down';
  }
  return 'same';
}

export function loadSummary(workouts, today = new Date()) {
  const [previous, current] = weeklyLoad(workouts, 2, today);
  const weekEnd = toIsoDate(addDays(startOfWeek(today), 6));
  const dates = (workouts ?? []).map((workout) => workout.workout_date).filter((date) => date >= current.weekStart && date <= weekEnd);
  const lastDay = [toIsoDate(addDays(today, -1)), ...dates].sort().at(-1);
  const until = toIsoDate(addDays(parseIsoDate(lastDay), -7));
  const [sameDays] = weeklyLoad((workouts ?? []).filter((workout) => workout.workout_date <= until), 2, today);
  const baseline = { ...sameDays, until };
  const change = percentChange(current.volume, baseline.volume);
  return { current, previous, baseline, change, trend: trend(change) };
}

export function estimatedOneRepMax(repetitions, weight) {
  const reps = positive(repetitions);
  const kg = positive(weight);
  if (reps === 0 || kg === 0) {
    return 0;
  }
  return reps === 1 ? round(kg, 1) : round(kg * (1 + reps / 30), 1);
}

function summarizeSession(workout, sets) {
  return {
    workoutId: workout.id,
    date: workout.workout_date,
    sets,
    volume: round(sets.reduce((sum, item) => sum + setVolume(item), 0)),
    maxWeight: Math.max(0, ...sets.map((item) => (positive(item.repetitions) > 0 ? positive(item.weight_kg) : 0))),
    bestOneRepMax: Math.max(0, ...sets.map((item) => estimatedOneRepMax(item.repetitions, item.weight_kg))),
    maxReps: Math.max(0, ...sets.map((item) => positive(item.repetitions))),
    minutes: sets.reduce((sum, item) => sum + positive(item.duration_minutes), 0)
  };
}

export function exerciseSessions(workouts, exerciseId) {
  return (workouts ?? [])
    .map((workout) => {
      const sets = (workout.workout_items ?? []).filter((item) => item.exercise_id === exerciseId);
      return sets.length === 0 ? null : summarizeSession(workout, sets);
    })
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const RECORD_KEYS = ['maxWeight', 'bestOneRepMax', 'volume', 'maxReps', 'minutes'];

export function personalRecords(sessions) {
  return Object.fromEntries(RECORD_KEYS.map((key) => {
    const best = sessions.reduce((top, session) => (session[key] > (top?.[key] ?? 0) ? session : top), null);
    return [key, best ? { value: best[key], date: best.date, workoutId: best.workoutId } : null];
  }));
}

function recordKind(session) {
  if (session.maxWeight > 0) {
    return ['maxWeight', 'bestOneRepMax'];
  }
  if (session.maxReps > 0) {
    return ['maxReps'];
  }
  return ['minutes'];
}

export function findNewRecords(history, workout) {
  const earlier = (history ?? []).filter((item) => item.id !== workout.id && item.workout_date <= workout.workout_date);
  const ids = [...new Set((workout.workout_items ?? []).map((item) => item.exercise_id).filter(Boolean))];
  return ids.flatMap((exerciseId) => {
    const previous = exerciseSessions(earlier, exerciseId);
    if (previous.length === 0) {
      return [];
    }
    const records = personalRecords(previous);
    const current = summarizeSession(workout, workout.workout_items.filter((item) => item.exercise_id === exerciseId));
    const key = recordKind(current).find((name) => current[name] > (records[name]?.value ?? 0));
    return key ? [{ exerciseId, key, value: current[key], previous: records[key]?.value ?? 0 }] : [];
  });
}

export function nextStep(session, increment = 2.5) {
  if (!session) {
    return null;
  }
  const withReps = session.sets.filter((item) => positive(item.repetitions) > 0);
  const weighted = withReps.filter((item) => positive(item.weight_kg) > 0);
  if (weighted.length > 0) {
    const top = Math.max(...weighted.map((item) => positive(item.weight_kg)));
    const reps = weighted.filter((item) => positive(item.weight_kg) === top).map((item) => positive(item.repetitions));
    return reps.every((count) => count >= reps[0])
      ? { kind: 'weight', weight: round(top + increment), reps: reps[0] }
      : { kind: 'even', weight: top, reps: reps[0] };
  }
  if (withReps.length > 0) {
    const reps = withReps.map((item) => positive(item.repetitions));
    return reps.every((count) => count >= reps[0])
      ? { kind: 'reps', weight: 0, reps: reps[0] + 1 }
      : { kind: 'even', weight: 0, reps: reps[0] };
  }
  const longest = Math.max(0, ...session.sets.map((item) => positive(item.duration_minutes)));
  return longest > 0 ? { kind: 'minutes', minutes: longest + 1 } : null;
}

export function weekStreak(workouts, target = 1, today = new Date()) {
  const goal = Math.max(1, Math.floor(Number(target)) || 1);
  const weeks = weeklyLoad(workouts, 104, today);
  let index = weeks.length - 1;
  if (weeks[index].workouts < goal) {
    index -= 1;
  }
  let streak = 0;
  while (index >= 0 && weeks[index].workouts >= goal) {
    streak += 1;
    index -= 1;
  }
  return streak;
}

export function activityCalendar(workouts, weeks = 12, today = new Date()) {
  const counts = new Map();
  (workouts ?? []).forEach((workout) => counts.set(workout.workout_date, (counts.get(workout.workout_date) ?? 0) + 1));
  const todayIso = toIsoDate(today);
  const first = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, week) => Array.from({ length: 7 }, (_, day) => {
    const iso = toIsoDate(addDays(first, week * 7 + day));
    return { iso, count: counts.get(iso) ?? 0, future: iso > todayIso };
  }));
}

export function muscleLoad(workouts, musclesByExercise, today = new Date()) {
  const start = toIsoDate(startOfWeek(today));
  const end = toIsoDate(addDays(startOfWeek(today), 6));
  const counts = {};
  (workouts ?? [])
    .filter((workout) => workout.workout_date >= start && workout.workout_date <= end)
    .forEach((workout) => {
      (workout.workout_items ?? []).forEach((item) => {
        (musclesByExercise[item.exercise_id] ?? []).forEach((muscle) => {
          counts[muscle] = (counts[muscle] ?? 0) + 1;
        });
      });
    });
  return counts;
}

export function muscleLevel(sets) {
  if (sets >= 10) {
    return 3;
  }
  if (sets >= 5) {
    return 2;
  }
  return sets > 0 ? 1 : 0;
}
