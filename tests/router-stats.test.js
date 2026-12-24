import { describe, expect, it, vi } from 'vitest';
import { parseHash, resolveRoute } from '../src/js/router.js';
import { bestWeightFor, goalProgress, goalSuggestions, groupByWeek, nextPlan, reachedExerciseGoals, weekDays, workoutLoad } from '../src/js/stats.js';
import { workoutsCsv } from '../src/js/export.js';
import { formatSeconds } from '../src/js/timer.js';
import { needsReload, translateError } from '../src/js/errors.js';
import { toIsoDate, labelShown } from '../src/js/format.js';
import { isValidConfig, normalizeSupabaseUrl } from '../src/js/config.js';

const ROUTES = ['login', 'register', 'dashboard', 'workouts', 'plans', 'exercises', 'goals', 'progress'];

describe('router', () => {
  it('разделя hash на име и параметри', () => {
    expect(parseHash('#/workouts/abc-123')).toEqual({ name: 'workouts', params: ['abc-123'] });
    expect(parseHash('')).toEqual({ name: '', params: [] });
  });

  it('пренасочва невлязъл потребител към вход', () => {
    expect(resolveRoute('#/dashboard', false, ROUTES)).toMatchObject({ name: 'login', redirect: true });
  });

  it('пренасочва влязъл потребител от вход към таблото', () => {
    expect(resolveRoute('#/login', true, ROUTES)).toMatchObject({ name: 'dashboard', redirect: true });
  });

  it('пренасочва непознат адрес към таблото', () => {
    expect(resolveRoute('#/nothing', true, ROUTES)).toMatchObject({ name: 'dashboard', redirect: true });
  });
});

describe('stats', () => {
  const today = new Date(2026, 10, 12);
  const workouts = [
    { workout_date: '2026-11-12', workout_items: Array(4).fill({}) },
    { workout_date: '2026-11-09', workout_items: Array(2).fill({}) },
    { workout_date: '2026-11-08', workout_items: Array(3).fill({}) },
    { workout_date: '2026-10-01', workout_items: Array(1).fill({}) }
  ];

  it('предлага плана, който не е правен най-дълго, и пропуска празните', () => {
    const item = [{}];
    const plans = [{ id: 'a', plan_items: item }, { id: 'b', plan_items: item }, { id: 'c', plan_items: [] }];
    const done = [{ plan_id: 'a', workout_date: '2026-12-18' }, { plan_id: 'b', workout_date: '2026-12-16' }, { plan_id: 'a', workout_date: '2026-12-01' }];
    expect(nextPlan(plans, done)).toEqual({ plan: plans[1], last: '2026-12-16' });
    expect(nextPlan([...plans, { id: 'd', plan_items: item }], done).plan.id).toBe('d');
    expect(nextPlan([plans[2]], done)).toBeNull();
  });

  it('показва обем, а за тренировка без тежест – минути или серии', () => {
    expect(workoutLoad({ workout_items: [{ repetitions: 10, weight_kg: 40 }, { repetitions: 5, weight_kg: 20 }] })).toBe('500 kg');
    expect(workoutLoad({ workout_items: [{ duration_minutes: 22 }] })).toBe('22 мин');
    expect(workoutLoad({ workout_items: [{ repetitions: 12 }, { repetitions: 10 }] })).toBe('2 серии');
  });

  it('подрежда дните на седмицата от понеделник до неделя с тренировките за всеки ден', () => {
    const days = weekDays(workouts, today);
    expect(days.map((day) => day.iso)).toEqual(['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']);
    expect(days.map((day) => day.workouts.length)).toEqual([1, 0, 0, 1, 0, 0, 0]);
    expect(days.filter((day) => day.isToday).map((day) => day.iso)).toEqual([toIsoDate(today)]);
  });

  it('групира тренировките по седмици, като неделя е в седмицата на понеделника преди нея', () => {
    expect(groupByWeek(workouts).map((week) => [week.weekStart, week.workouts.length])).toEqual([
      ['2026-11-09', 2],
      ['2026-11-02', 1],
      ['2026-09-28', 1]
    ]);
  });

  it('изчислява напредък към седмична цел без да надхвърля 100%', () => {
    const goal = { goal_type: 'workouts_per_week', target_value: 3, completed: false };
    expect(goalProgress(goal, 2)).toBe(67);
    expect(goalProgress(goal, 5)).toBe(100);
    expect(goalProgress({ ...goal, goal_type: 'custom' }, 2)).toBeNull();
  });

  it('изчислява напредък към цел за седмичен обем от резултата на алгоритъма', () => {
    const goal = { goal_type: 'weekly_volume', target_value: 5000, completed: false };
    expect(goalProgress(goal, 2, 2505)).toBe(50);
    expect(goalProgress(goal, 2, 9000)).toBe(100);
    expect(goalProgress(goal, 2)).toBe(0);
    expect(goalProgress({ ...goal, completed: true }, 0, 0)).toBe(100);
    expect(goalSuggestions('weekly_volume', { volume: 6930 })).toEqual([7300, 7650, 8350]);
    expect(goalSuggestions('weekly_volume', { volume: 100 })).toEqual([150]);
    expect(goalSuggestions('exercise_weight')).toEqual([]);
  });
});

describe('translateError', () => {
  it('превежда грешка при вход', () => {
    expect(translateError({ message: 'Invalid login credentials' })).toBe('Грешен имейл или парола.');
  });

  it('различава незаредена част от сайта от липса на връзка', () => {
    const chrome = new TypeError('Failed to fetch dynamically imported module: http://localhost:5173/js/charts.js');
    const safari = new TypeError('Importing a module script failed.');
    const network = new TypeError('Failed to fetch');
    expect([chrome, safari, network].map(needsReload)).toEqual([true, true, false]);
    expect(translateError(chrome)).toMatch('Презаредете');
    expect(translateError(safari)).toMatch('Презаредете');
    expect(translateError(network)).toMatch('интернет');
  });

  it('превежда нарушена уникалност', () => {
    expect(translateError({ code: '23505', message: 'duplicate key' })).toBe('Вече съществува запис с това име.');
  });

  it('връща общо съобщение за непозната грешка и я записва в конзолата', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(translateError({ message: 'boom' })).toMatch('неочаквана');
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });

  it('подсказва за грешен адрес при отговор 404', () => {
    expect(translateError({ message: 'Not Found', status: 404 })).toMatch('VITE_SUPABASE_URL');
  });

  it('разпознава невалиден API ключ', () => {
    expect(translateError({ message: 'Invalid API key' })).toMatch('.env');
  });
});

describe('config', () => {
  it('премахва /rest/v1/ и наклонени черти от адреса', () => {
    expect(normalizeSupabaseUrl('https://abc.supabase.co/rest/v1/')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl(' https://abc.supabase.co/ ')).toBe('https://abc.supabase.co');
    expect(normalizeSupabaseUrl('https://abc.supabase.co/auth/v1')).toBe('https://abc.supabase.co');
  });

  it('приема само попълнена конфигурация', () => {
    expect(isValidConfig('https://abc.supabase.co', 'sb_publishable_x')).toBe(true);
    expect(isValidConfig('https://your-project-ref.supabase.co', 'x')).toBe(false);
    expect(isValidConfig('https://abc.supabase.co', '')).toBe(false);
    expect(isValidConfig('abc.supabase.co', 'x')).toBe(false);
  });
});

describe('цели по упражнение, CSV и таймер', () => {
  const workouts = [
    { id: 'w1', title: 'Сила; тежко', workout_date: '2026-12-10', rpe: 8, workout_items: [{ exercise_id: 'squat', set_number: 1, repetitions: 5, weight_kg: 62.5, duration_minutes: null }] },
    { id: 'w0', title: 'Начало', workout_date: '2026-12-01', rpe: null, workout_items: [{ exercise_id: 'run', set_number: 1, repetitions: null, weight_kg: null, duration_minutes: 20 }] }
  ];
  const goal = { goal_type: 'exercise_weight', exercise_id: 'squat', target_value: 60, completed: false };

  it('взима най-голямата тежест за целта и я брои като изпълнена', () => {
    expect(bestWeightFor(goal, workouts)).toBe(62.5);
    expect(goalProgress({ ...goal, target_value: 125 }, 0, 0, 62.5)).toBe(50);
    expect(reachedExerciseGoals([goal, { ...goal, target_value: 70 }, { ...goal, completed: true }], workouts)).toEqual([goal]);
  });

  it('прави CSV за Excel: BOM, точка и запетая, кавички и подредба по дата', () => {
    const csv = workoutsCsv(workouts, [{ id: 'squat', name: 'Клек с щанга' }, { id: 'run', name: 'Бягане' }]);
    const lines = csv.split('\r\n');
    expect(csv.startsWith('\ufeff')).toBe(true);
    expect(lines[0]).toBe('\ufeffДата;Заглавие;Упражнение;Серия;Повторения;Тежест (kg);Минути;' + lines[0].split(';')[7]);
    expect(lines[1]).toBe('2026-12-01;Начало;Бягане;1;;;20;');
    expect(lines[2]).toBe('2026-12-10;"Сила; тежко";Клек с щанга;1;5;62,5;;8');
  });

  it('показва секундите като минути и секунди', () => {
    expect([0, 59, 60, 90, 180].map(formatSeconds)).toEqual(['0:00', '0:59', '1:00', '1:30', '3:00']);
  });
});

describe('пръстени и мини графики', async () => {
  const { progressRing, sparkline, trendValues } = await import('../src/js/graphics.js');

  it('пръстенът показва процента и е достъпен като лента за напредък', () => {
    const ring = progressRing(25, 'Напредък');
    expect(ring).toContain('aria-valuenow="25"');
    expect(ring).toContain('>25%<');
    expect(progressRing(100, 'x')).toContain('is-done');
    expect(progressRing(null, 'x')).toContain('aria-hidden="true"');
    expect(progressRing(140, 'x')).toContain('aria-valuenow="100"');
  });

  it('мини графиката рисува линия само при поне две точки и знае посоката', () => {
    expect(sparkline([50])).toBe('');
    expect(sparkline([40, 45, 50])).toContain('data-trend="up"');
    expect(sparkline([50, 45])).toContain('data-trend="down"');
    expect(sparkline([50, 50])).toContain('data-trend="same"');
  });

  it('взима изчисления максимум, а без тежест – повторенията или минутите', () => {
    expect(trendValues([{ bestOneRepMax: 50, maxReps: 8 }, { bestOneRepMax: 53, maxReps: 8 }])).toEqual([50, 53]);
    expect(trendValues([{ bestOneRepMax: 0, maxReps: 10 }, { bestOneRepMax: 0, maxReps: 12 }])).toEqual([10, 12]);
    expect(trendValues([{ bestOneRepMax: 0, maxReps: 0, minutes: 20 }, { bestOneRepMax: 0, maxReps: 0, minutes: 25 }])).toEqual([20, 25]);
  });
});

describe('дати под 3D графиката', () => {
  it('скрива всяка втора дата, а последната остава винаги', () => {
    const roomy = () => 1;
    expect([0, 1, 2, 3, 4].map((fromEnd) => labelShown(fromEnd, roomy))).toEqual([true, true, true, true, true]);
    const cramped = (every) => every * 0.6;
    expect([0, 1, 2, 3, 4, 6].map((fromEnd) => labelShown(fromEnd, cramped))).toEqual([true, false, true, false, true, true]);
  });

  it('на границата на мястото датата е или видима, или скрита, никога наполовина, и не мига', () => {
    const edge = () => 0.92;
    expect(labelShown(1, edge, false)).toBe(false);
    expect(labelShown(1, edge, true)).toBe(true);
    expect(labelShown(1, () => 0.8, true)).toBe(false);
  });
});
