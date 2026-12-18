import { describe, expect, it } from 'vitest';
import { changeSteps, goalSteps, muscleSteps, namedResults, nextSteps, recordSteps, streakSteps, volumeSteps, weekSteps } from '../src/js/algoExamples.js';
import { exerciseSessions, loadSummary, weekStreak } from '../src/js/algorithm.js';

const set = (exercise_id, repetitions, weight_kg, duration_minutes = null) => ({ exercise_id, repetitions, weight_kg, duration_minutes });
const exercises = [{ id: 'squat', name: 'Клек' }, { id: 'plank', name: 'Планк' }];
const last = { id: 'w1', title: 'Крака', workout_date: '2026-11-03', workout_items: [set('squat', 10, 40), set('squat', 10, 40)] };
const now = { id: 'w2', title: 'Крака', workout_date: '2026-11-10', workout_items: [set('squat', 8, 50), set('squat', 8, 50), set('squat', 6, 50), set('plank', null, null, 2)] };
const today = new Date(2026, 10, 12);
const clean = (steps) => steps.map((step) => step.replace(/\s/g, ' '));

describe('сметки с числата на потребителя', () => {
  it('разписва обема по упражнения', () => {
    expect(clean(volumeSteps(now, exercises))).toEqual([
      'Клек: 2 × 8 × 50 kg = 800 kg',
      'Клек: 6 × 50 kg = 300 kg',
      'Планк: без тежест, не влиза в обема',
      'Минутите се събират отделно: 2 мин',
      'Общо: 800 + 300 = 1100 kg'
    ]);
    expect(volumeSteps({ workout_items: [] })).toEqual([]);
    expect(clean(weekSteps([now, last])).at(-1)).toBe('Общо: 1100 + 800 = 1900 kg');
  });

  it('разписва промяната и обяснява липсата на процент', () => {
    const steps = clean(changeSteps(loadSummary([last, now], today)));
    expect(steps).toHaveLength(3);
    expect(steps[1]).toContain('800 kg');
    expect(steps.at(-1)).toBe('(1100 − 800) / 800 × 100 = 37,5%');
    expect(changeSteps(loadSummary([now], today)).at(-1)).toContain('На 0 не се дели');
    expect(changeSteps(loadSummary([last], new Date(2026, 10, 9))).at(-1)).toContain('тепърва започва');
  });

  it('разписва цел, рекорд и следваща стъпка', () => {
    const week = loadSummary([last, now], today).current;
    const goal = { goal_type: 'exercise_weight', exercise_id: 'squat', target_value: 60 };
    expect(clean(goalSteps(goal, week, [last, now])).slice(1)).toEqual(['50 / 60 × 100 = 83,33', 'Закръглено, но най-много 100: 83%']);
    expect(goalSteps({ goal_type: 'custom', target_value: 5 }, week, [])).toHaveLength(1);
    const sessions = exerciseSessions([last, now], 'squat');
    expect(clean(recordSteps(sessions)).at(-1)).toBe('50 × (1 + 8 / 30) = 63,3 kg');
    expect(clean(nextSteps(sessions.at(-1))).slice(1)).toEqual(['50 kg: 8, 8, 6 повт.', 'Има серия под 8 повт.: първо 8 повт. във всяка']);
    expect(clean(nextSteps(sessions[0])).at(-1)).toBe('Няма серия под 10 повт.: 40 + 2,5 = 42,5 kg');
    const plank = nextSteps(exerciseSessions([now], 'plank')[0]);
    expect(clean(namedResults([{ name: 'Планк', steps: plank }, { name: 'Бягане', steps: nextSteps(undefined) }]))).toEqual(['Планк: 2 + 1 = 3 мин']);
  });

  it('разписва поредицата и мускулите', () => {
    const workouts = [last, now];
    const steps = streakSteps(workouts, 1, weekStreak(workouts, 1, today), today);
    expect(steps).toHaveLength(5);
    expect(steps[3]).toContain('поредицата спира тук');
    expect(steps.at(-1)).toBe('Поредни изпълнени седмици: 2');
    expect(muscleSteps({ quads: 3, glutes: 6 })).toEqual([
      expect.stringContaining('6 серии, ниво 2'),
      expect.stringContaining('3 серии, ниво 1'),
      'Натоварени мускули: 2 от 13'
    ]);
    expect(muscleSteps({})).toEqual([]);
  });
});
