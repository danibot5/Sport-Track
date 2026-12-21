import { describe, expect, it } from 'vitest';
import { addDays, toIsoDate } from '../src/js/format.js';
import { activityFeed, muscleGaps, pickActivity, trainingDays } from '../src/js/reminders.js';

const monday = new Date(2026, 11, 21);
const exercises = [{ id: 'squat', muscles: ['quads'] }, { id: 'row', muscles: ['back'] }];

function workout(daysAgo, { exercise = 'squat', weight = 50, plan = null, today = monday } = {}) {
  return {
    id: `w${daysAgo}`,
    title: 'Т',
    workout_date: toIsoDate(addDays(today, -daysAgo)),
    plan_id: plan,
    workout_items: [{ exercise_id: exercise, set_number: 1, repetitions: 5, weight_kg: weight }]
  };
}

const kinds = (data, today = monday) => activityFeed({ workouts: [], goals: [], exercises, ...data }, today).map((item) => item.kind);
const goal = (values) => ({ id: 'g', title: 'Ц', completed: false, due_date: null, exercise_id: null, ...values });

describe('trainingDays', () => {
  it('брои дните от последните 6 седмици, без днес и без втора тренировка за деня', () => {
    const { counts, weeks } = trainingDays([workout(0), workout(3), workout(7), workout(7), workout(14), workout(43)], monday);
    expect(counts).toEqual([2, 0, 0, 0, 1, 0, 0]);
    expect(weeks).toBe(2);
    expect(trainingDays([], monday)).toEqual({ counts: [0, 0, 0, 0, 0, 0, 0], weeks: 0 });
  });
});

describe('activityFeed', () => {
  it('подсеща в обичайния ден с плана от същия ден, но не и след запис днес', () => {
    const usual = [workout(3, { plan: 'b' }), workout(7, { plan: 'a' }), workout(14, { plan: 'a' })];
    const [first] = activityFeed({ workouts: usual, goals: [], exercises }, monday);
    expect(first).toMatchObject({ kind: 'today', times: 2, weekday: 0, plan: { plan_id: 'a' } });
    expect(kinds({ workouts: [workout(0), ...usual] })).not.toContain('today');
    expect(kinds({ workouts: usual }, addDays(monday, 1))).not.toContain('today');
  });

  it('един път не е навик', () => {
    expect(kinds({ workouts: [workout(3), workout(7)] })).not.toContain('today');
  });

  it('след 7 дни без тренировка остава само подсещане за връщане, без мускул', () => {
    const workouts = [workout(8), workout(15), workout(9, { exercise: 'row' })];
    expect(kinds({ workouts })).toEqual(['away']);
    expect(kinds({ workouts: [workout(6)] })).not.toContain('away');
  });

  it('пази поредицата в края на седмицата, а не в началото ѝ', () => {
    const friday = addDays(monday, 4);
    const workouts = [workout(5, { today: friday }), workout(12, { today: friday })];
    expect(kinds({ workouts }, friday)).toContain('streak');
    expect(kinds({ workouts }, addDays(monday, 1))).not.toContain('streak');
    expect(kinds({ workouts: [workout(0, { today: friday }), ...workouts] }, friday)).not.toContain('streak');
  });

  it('срок до 7 дни, просрочена, почти готова и изпълнена цел', () => {
    const due = (days) => goal({ goal_type: 'custom', target_value: 1, due_date: toIsoDate(addDays(monday, days)) });
    expect(activityFeed({ workouts: [], goals: [due(0)], exercises }, monday)).toMatchObject([{ kind: 'due', days: 0, score: 90 }]);
    expect(kinds({ goals: [due(7)] })).toEqual(['due']);
    expect(kinds({ goals: [due(8)] })).toEqual([]);
    expect(kinds({ goals: [due(-1)] })).toEqual(['overdue']);
    expect(kinds({ goals: [{ ...due(-1), completed: true }] })).toEqual([]);
    const volume = (target) => goal({ goal_type: 'weekly_volume', target_value: target });
    expect(kinds({ workouts: [workout(0)], goals: [volume(300)] })).toContain('near');
    expect(kinds({ workouts: [workout(0)], goals: [volume(250)] })).toContain('done');
    expect(kinds({ workouts: [workout(0)], goals: [volume(1000)] })).toEqual([]);
  });

  it('намира пропуснатия мускул и новия рекорд', () => {
    const workouts = [workout(1, { weight: 60 }), workout(4), workout(9, { exercise: 'row' })];
    expect(muscleGaps(workouts, exercises, monday)[0]).toMatchObject({ muscle: 'back', days: 9 });
    const feed = activityFeed({ workouts, goals: [], exercises }, monday);
    expect(feed.find((item) => item.kind === 'muscle')).toMatchObject({ muscle: 'back', score: 49 });
    expect(feed.find((item) => item.kind === 'record')).toMatchObject({ news: true, exerciseId: 'squat', value: 60, previous: 50 });
  });
});

describe('pickActivity', () => {
  it('показва най-много 5, без скритите', () => {
    const feed = [...[9, 8, 7, 6, 5].map((n) => ({ id: `r${n}` })), { id: 'n1', news: true }, { id: 'n2', news: true }];
    const all = pickActivity(feed);
    expect(all.reminders.map((item) => item.id)).toEqual(['r9', 'r8', 'r7', 'r6']);
    expect(all.news).toHaveLength(1);
    const less = pickActivity(feed, ['r9', 'r8', 'n1']);
    expect(less.reminders.map((item) => item.id)).toEqual(['r7', 'r6', 'r5']);
    expect(less.news.map((item) => item.id)).toEqual(['n2']);
  });
});
