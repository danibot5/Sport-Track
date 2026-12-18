import { estimatedOneRepMax, muscleLevel, nextStep, personalRecords, setVolume, weeklyLoad, workoutMinutes, workoutVolume } from './algorithm.js';
import { addDays, formatDate, formatNumber, formatWeekRange, parseIsoDate } from './format.js';
import { t, tn } from './i18n.js';
import { MUSCLES } from './muscles.js';
import { bestWeightFor, goalCurrentValue, goalProgress, recordValue, setsSummary, workoutLoad } from './stats.js';

const kg = (value) => `${formatNumber(value)} kg`;

function total(volumes) {
  const sum = kg(volumes.reduce((result, volume) => result + volume, 0));
  const parts = volumes.map((volume) => formatNumber(volume)).join(' + ');
  return t('algo.own.total', { sum: volumes.length > 1 ? `${parts} = ${sum}` : sum });
}

function weekRange(weekStart) {
  const start = parseIsoDate(weekStart);
  return formatWeekRange(start, addDays(start, 6));
}

export function volumeSteps(workout, exercises = []) {
  const groups = new Map();
  (workout.workout_items ?? []).forEach((item) => {
    const name = item.exercise?.name ?? exercises.find((exercise) => exercise.id === item.exercise_id)?.name ?? t('wo.unknownExercise');
    const volume = setVolume(item);
    const key = volume > 0 ? `${name}|${item.repetitions}|${item.weight_kg}` : name;
    const group = groups.get(key) ?? { name, item, count: 0, volume: 0 };
    groups.set(key, { ...group, count: group.count + 1, volume: group.volume + volume });
  });
  const steps = [...groups.values()].map(({ name, item, count, volume }) => (volume > 0
    ? `${name}: ${count > 1 ? `${count} × ` : ''}${formatNumber(item.repetitions)} × ${kg(item.weight_kg)} = ${kg(volume)}`
    : t('algo.own.noWeight', { name })));
  const minutes = workoutMinutes(workout);
  if (minutes > 0) {
    steps.push(t('algo.own.minutes', { n: formatNumber(minutes) }));
  }
  const volumes = [...groups.values()].map((group) => group.volume).filter((volume) => volume > 0);
  return volumes.length > 0 ? [...steps, total(volumes)] : steps;
}

export function weekSteps(workouts) {
  const steps = workouts.map((workout) => `${workout.title}: ${workoutLoad(workout)}`);
  const volumes = workouts.map(workoutVolume).filter((volume) => volume > 0);
  return volumes.length > 0 ? [...steps, total(volumes)] : steps;
}

export function weekListSteps(weeks) {
  return weeks.map((week) => `${weekRange(week.weekStart)}: ${tn('plural.workouts', week.workouts)}, ${kg(week.volume)}`);
}

export function changeSteps({ current, previous, baseline, change }) {
  const now = t('algo.own.thisWeek', { value: kg(current.volume) });
  if (baseline.until < previous.weekStart) {
    return [now, t('algo.own.tooEarly')];
  }
  const a = formatNumber(current.volume);
  const b = formatNumber(baseline.volume);
  return [
    now,
    t('algo.own.lastWeek', { date: formatDate(baseline.until), value: kg(baseline.volume) }),
    change === null ? t('algo.own.noBase') : `(${a} − ${b}) / ${b} × 100 = ${formatNumber(change)}%`
  ];
}

export function goalSteps(goal, week, workouts) {
  if (goal.completed) {
    return [t('algo.own.goalDone')];
  }
  const best = bestWeightFor(goal, workouts);
  const current = goalCurrentValue(goal, week.workouts, week.volume, best);
  const progress = goalProgress(goal, week.workouts, week.volume, best);
  if (progress === null) {
    return [t('algo.own.goalCustom')];
  }
  const values = { current: formatNumber(current), target: formatNumber(goal.target_value) };
  return [
    t('algo.own.goalValues', values),
    `${values.current} / ${values.target} × 100 = ${formatNumber((current / Number(goal.target_value)) * 100)}`,
    t('algo.own.goalResult', { n: progress })
  ];
}

export function recordSteps(sessions) {
  const records = personalRecords(sessions);
  const describe = (key) => `${t(`records.${key}`)}: ${recordValue(key, records[key].value)} (${formatDate(records[key].date)})`;
  const best = records.bestOneRepMax;
  if (!best) {
    return ['maxReps', 'minutes'].filter((key) => records[key]).slice(0, 1).map(describe);
  }
  const set = sessions.flatMap((session) => session.sets).find((item) => estimatedOneRepMax(item.repetitions, item.weight_kg) === best.value);
  const values = { reps: formatNumber(set.repetitions), weight: formatNumber(set.weight_kg), date: formatDate(best.date) };
  return [
    describe('maxWeight'),
    t('algo.own.bestSet', values),
    Number(set.repetitions) === 1 ? t('algo.own.oneRep', values) : `${values.weight} × (1 + ${values.reps} / 30) = ${kg(best.value)}`
  ];
}

export function nextSteps(session) {
  const step = nextStep(session);
  if (!step) {
    return [];
  }
  const last = t('last.on', { date: formatDate(session.date), sets: setsSummary(session.sets) });
  if (step.kind === 'minutes') {
    return [last, t('algo.own.nextMinutes', { from: formatNumber(step.minutes - 1), to: formatNumber(step.minutes) })];
  }
  const top = session.maxWeight;
  const reps = session.sets
    .filter((item) => Number(item.repetitions) > 0 && (!top || Number(item.weight_kg) === top))
    .map((item) => Number(item.repetitions));
  const values = { first: reps[0], next: step.reps, from: formatNumber(top), step: formatNumber(step.weight - top), to: formatNumber(step.weight) };
  const result = {
    weight: () => t('algo.own.nextWeight', values),
    reps: () => t('algo.own.nextReps', values),
    even: () => t('algo.own.nextEven', values)
  };
  return [last, `${top ? `${kg(top)}: ` : ''}${t('unit.reps', { n: reps.join(', ') })}`, result[step.kind]()];
}

export function namedResults(entries) {
  return entries.filter(({ steps }) => steps.length > 0).map(({ name, steps }) => `${name}: ${steps.at(-1)}`);
}

export function streakSteps(workouts, target, streak, today = new Date()) {
  const weeks = weeklyLoad(workouts, 6, today).reverse();
  const broken = weeks.findIndex((week, index) => index > 0 && week.workouts < target);
  const shown = broken < 0 ? weeks : weeks.slice(0, broken + 1);
  const more = streak - shown.filter((week) => week.workouts >= target).length;
  const note = (week, index) => {
    if (week.workouts >= target) {
      return t('algo.own.weekMet');
    }
    return index === 0 ? t('algo.own.weekOpen') : t('algo.own.weekMissed');
  };
  return [
    t('algo.own.streakGoal', { workouts: tn('plural.workouts', target) }),
    ...shown.map((week, index) => `${weekRange(week.weekStart)}: ${tn('plural.workouts', week.workouts)}, ${note(week, index)}`),
    ...(more > 0 ? [t('algo.own.streakMore', { n: more })] : []),
    t('algo.own.streakResult', { n: streak })
  ];
}

export function muscleSteps(counts) {
  const trained = MUSCLES.filter((muscle) => counts[muscle] > 0).sort((a, b) => counts[b] - counts[a]);
  return trained.length === 0 ? [] : [
    ...trained.map((muscle) => t('algo.own.muscle', { muscle: t(`muscle.${muscle}`), sets: tn('plural.sets', counts[muscle]), level: muscleLevel(counts[muscle]) })),
    t('algo.own.muscleResult', { n: trained.length, total: MUSCLES.length })
  ];
}
