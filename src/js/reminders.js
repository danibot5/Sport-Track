import { findNewRecords, loadSummary, weekStreak } from './algorithm.js';
import { addDays, parseIsoDate, startOfWeek, toIsoDate } from './format.js';
import { bestWeightFor, goalProgress, weeklyTarget } from './stats.js';

const DAY = 24 * 60 * 60 * 1000;
const HABIT_WEEKS = 6;
const LONG_BREAK = 7;

export function daysBetween(from, to) {
  return Math.round((parseIsoDate(to) - parseIsoDate(from)) / DAY);
}

export function trainingDays(workouts, today = new Date()) {
  const end = toIsoDate(today);
  const start = toIsoDate(addDays(today, -7 * HABIT_WEEKS));
  const dates = [...new Set(workouts.map((workout) => workout.workout_date))].filter((date) => date >= start && date < end).sort();
  const counts = Array(7).fill(0);
  dates.forEach((date) => {
    counts[(parseIsoDate(date).getDay() + 6) % 7] += 1;
  });
  return { counts, weeks: dates.length ? Math.ceil(daysBetween(dates[0], end) / 7) : 0 };
}

export function muscleGaps(workouts, exercises, today = new Date()) {
  const end = toIsoDate(today);
  const muscles = new Map(exercises.map((exercise) => [exercise.id, exercise.muscles ?? []]));
  const last = new Map();
  workouts.filter((workout) => workout.workout_date <= end).forEach((workout) => {
    (workout.workout_items ?? []).flatMap((item) => muscles.get(item.exercise_id) ?? []).forEach((muscle) => {
      if (workout.workout_date > (last.get(muscle) ?? '')) {
        last.set(muscle, workout.workout_date);
      }
    });
  });
  return [...last].map(([muscle, date]) => ({ muscle, date, days: daysBetween(date, end) })).sort((a, b) => b.days - a.days);
}

function goalReminder(goal, { week, workouts, todayIso, weekStart }) {
  const progress = goalProgress(goal, week.workouts, week.volume, bestWeightFor(goal, workouts));
  const days = goal.due_date ? daysBetween(todayIso, goal.due_date) : null;
  if (progress === 100) {
    return { id: `done-${goal.id}-${weekStart}`, kind: 'done', news: true, score: 40, goal };
  }
  if (days !== null && days < 0) {
    return { id: `overdue-${goal.id}-${goal.due_date}`, kind: 'overdue', score: 60, goal };
  }
  if (days !== null && days <= 7) {
    return { id: `due-${goal.id}-${goal.due_date}`, kind: 'due', score: 90 - days * 5, goal, days };
  }
  return progress >= 75 ? { id: `near-${goal.id}-${weekStart}`, kind: 'near', score: 65, goal } : null;
}

function workoutReminders({ workouts, goals, exercises }, { today, todayIso, weekStart, week }) {
  const past = workouts.filter((workout) => workout.workout_date <= todayIso).sort((a, b) => b.workout_date.localeCompare(a.workout_date));
  if (past.length === 0) {
    return [];
  }
  const items = [];
  const dayOf = (workout) => (parseIsoDate(workout.workout_date).getDay() + 6) % 7;
  const weekday = (today.getDay() + 6) % 7;
  const last = past[0].workout_date;
  const away = daysBetween(last, todayIso);
  const habit = trainingDays(workouts, today);
  const times = habit.counts[weekday];
  const planned = past.filter((workout) => workout.plan_id);
  const plan = planned.find((workout) => dayOf(workout) === weekday) ?? planned[0];
  if (away >= LONG_BREAK) {
    items.push({ id: `away-${last}`, kind: 'away', score: 100, days: away, date: last, plan });
  } else if (away > 0 && times >= 2 && times >= habit.weeks / 2) {
    items.push({ id: `today-${todayIso}`, kind: 'today', score: 85, times, habit, weekday, plan });
  }

  const target = weeklyTarget(goals);
  const streak = weekStreak(workouts, target, today);
  const missing = target - week.workouts;
  const daysLeft = 7 - weekday;
  if (streak >= 2 && missing > 0 && (daysLeft <= 3 || missing >= daysLeft)) {
    items.push({ id: `streak-${weekStart}`, kind: 'streak', score: missing >= daysLeft ? 95 : 80, streak, missing });
  }

  const gap = muscleGaps(workouts, exercises, today).find(({ days }) => days >= LONG_BREAK && days <= 28);
  if (gap && away < LONG_BREAK) {
    items.push({ id: `muscle-${gap.muscle}-${weekStart}`, kind: 'muscle', score: 40 + Math.min(gap.days, 20), ...gap });
  }

  const records = new Map();
  past.filter((workout) => daysBetween(workout.workout_date, todayIso) < 7).forEach((workout) => {
    findNewRecords(past, workout).filter((record) => !records.has(record.exerciseId)).forEach((record) => {
      const score = 50 - daysBetween(workout.workout_date, todayIso);
      records.set(record.exerciseId, { id: `record-${workout.id}-${record.exerciseId}`, kind: 'record', news: true, score, ...record });
    });
  });
  return [...items, ...records.values()];
}

export function activityFeed(data, today = new Date()) {
  const todayIso = toIsoDate(today);
  const weekStart = toIsoDate(startOfWeek(today));
  const week = loadSummary(data.workouts, today).current;
  const dates = { today, todayIso, weekStart, week };
  const goals = data.goals.filter((goal) => !goal.completed).map((goal) => goalReminder(goal, { ...dates, workouts: data.workouts }));
  return [...goals.filter(Boolean), ...workoutReminders(data, dates)].sort((a, b) => b.score - a.score);
}

export function pickActivity(feed, hidden = []) {
  const shown = feed.filter((item) => !hidden.includes(item.id));
  const reminders = shown.filter((item) => !item.news).slice(0, 4);
  const news = shown.filter((item) => item.news).slice(0, reminders.length === 4 ? 1 : 2);
  return { reminders, news };
}
