import { describe, expect, it } from 'vitest';
import { activityCalendar, muscleLevel, muscleLoad, weekStreak, estimatedOneRepMax, exerciseSessions, findNewRecords, loadSummary, nextStep, percentChange, personalRecords, setVolume, trend, weeklyLoad, workoutMinutes, workoutVolume } from '../src/js/algorithm.js';

const today = new Date(2026, 10, 12); // четвъртък, 12.11.2026; седмицата започва на 09.11

function sets(count, repetitions, weight_kg) {
  return Array.from({ length: count }, () => ({ repetitions, weight_kg, duration_minutes: null }));
}

// Ръчен пример 2 от docs/TESTS.md
const fullBodyWorkout = {
  workout_date: '2026-11-10',
  workout_items: [
    ...sets(3, 8, 42.5),
    { repetitions: 8, weight_kg: 30 },
    { repetitions: 8, weight_kg: 30 },
    { repetitions: 6, weight_kg: 30 },
    ...sets(3, 10, 27.5),
    { repetitions: null, weight_kg: null, duration_minutes: 1 },
    { repetitions: null, weight_kg: null, duration_minutes: 1 }
  ]
};

describe('setVolume', () => {
  it('умножава повторения по тежест (ръчен пример 1)', () => {
    expect(setVolume({ repetitions: 8, weight_kg: 40 })).toBe(320);
  });

  it('работи с дробна тежест и стойности като текст', () => {
    expect(setVolume({ repetitions: '10', weight_kg: '27.5' })).toBe(275);
  });

  it('дава 0 за серия без тежест, с отрицателна или нечислова стойност', () => {
    expect(setVolume({ repetitions: 15, weight_kg: null })).toBe(0);
    expect(setVolume({ repetitions: 15, weight_kg: 0 })).toBe(0);
    expect(setVolume({ repetitions: -5, weight_kg: 20 })).toBe(0);
    expect(setVolume({ repetitions: 'abc', weight_kg: 20 })).toBe(0);
    expect(setVolume(null)).toBe(0);
  });
});

describe('workoutVolume и workoutMinutes', () => {
  it('сумира обема на всички серии (ръчен пример 2)', () => {
    expect(workoutVolume(fullBodyWorkout)).toBe(2505);
  });

  it('пази продължителността отделно от обема', () => {
    expect(workoutMinutes(fullBodyWorkout)).toBe(2);
    expect(workoutMinutes({ workout_items: [{ duration_minutes: 20 }, { duration_minutes: 22 }] })).toBe(42);
  });

  it('връща 0 за тренировка без серии', () => {
    expect(workoutVolume({ workout_date: '2026-11-10', workout_items: [] })).toBe(0);
    expect(workoutVolume({})).toBe(0);
  });
});

describe('weeklyLoad', () => {
  it('връща празни седмици без тренировки', () => {
    expect(weeklyLoad([], 2, today)).toEqual([
      { weekStart: '2026-11-02', workouts: 0, sets: 0, volume: 0, minutes: 0 },
      { weekStart: '2026-11-09', workouts: 0, sets: 0, volume: 0, minutes: 0 }
    ]);
  });

  it('слага неделя в същата седмица като понеделник', () => {
    const weeks = weeklyLoad(
      [
        { workout_date: '2026-11-02', workout_items: sets(1, 10, 10) },
        { workout_date: '2026-11-08', workout_items: sets(1, 10, 20) },
        { workout_date: '2026-11-09', workout_items: sets(1, 10, 30) }
      ],
      2,
      today
    );
    expect(weeks.map((week) => week.volume)).toEqual([300, 300]);
    expect(weeks.map((week) => week.workouts)).toEqual([2, 1]);
  });

  it('пропуска стари и бъдещи тренировки', () => {
    const weeks = weeklyLoad(
      [
        { workout_date: '2026-10-01', workout_items: sets(1, 10, 100) },
        { workout_date: '2026-11-16', workout_items: sets(1, 10, 100) }
      ],
      2,
      today
    );
    expect(weeks.every((week) => week.workouts === 0 && week.volume === 0)).toBe(true);
  });

  it('брои серии, обем и минути за седмицата', () => {
    const [current] = weeklyLoad([fullBodyWorkout], 1, today);
    expect(current).toEqual({ weekStart: '2026-11-09', workouts: 1, sets: 11, volume: 2505, minutes: 2 });
  });

  it('приема поне една седмица при невалиден брой', () => {
    expect(weeklyLoad([], 0, today)).toHaveLength(1);
  });
});

describe('percentChange и trend', () => {
  it('изчислява ръст и спад (ръчен пример 3)', () => {
    expect(percentChange(2500, 2000)).toBe(25);
    expect(percentChange(1200, 1600)).toBe(-25);
    expect(percentChange(2120, 2000)).toBe(6);
  });

  it('закръгля до една десета', () => {
    expect(percentChange(1000, 3000)).toBe(-66.7);
  });

  it('няма база за сравнение при предходен обем 0', () => {
    expect(percentChange(500, 0)).toBeNull();
    expect(trend(null)).toBe('none');
  });

  it('определя посоката на промяната', () => {
    expect(trend(12.5)).toBe('up');
    expect(trend(-3)).toBe('down');
    expect(trend(0)).toBe('same');
  });
});

describe('loadSummary', () => {
  it('сравнява текущата с предходната седмица', () => {
    const summary = loadSummary(
      [
        { workout_date: '2026-11-03', workout_items: sets(5, 10, 40) },
        fullBodyWorkout
      ],
      today
    );
    expect(summary.previous.volume).toBe(2000);
    expect(summary.current.volume).toBe(2505);
    expect(summary.change).toBe(25.3);
    expect(summary.trend).toBe('up');
  });

  it('сравнява само до същия ден, докато седмицата още тече', () => {
    const lastWeek = [
      { workout_date: '2026-11-02', workout_items: sets(1, 10, 100) },
      { workout_date: '2026-11-05', workout_items: sets(1, 10, 200) }
    ];
    const monday = { workout_date: '2026-11-09', workout_items: sets(1, 10, 110) };
    const wednesday = loadSummary([...lastWeek, monday], new Date(2026, 10, 11));
    expect(wednesday.previous.volume).toBe(3000);
    expect(wednesday.baseline).toMatchObject({ volume: 1000, until: '2026-11-03' });
    expect(wednesday.change).toBe(10);
    expect(loadSummary([...lastWeek, monday], today).change).toBe(10);
    expect(loadSummary([...lastWeek, monday], new Date(2026, 10, 13)).change).toBe(-63.3);
  });

  it('не показва спад в понеделник, преди да е имало тренировка', () => {
    const summary = loadSummary([{ workout_date: '2026-11-02', workout_items: sets(1, 10, 100) }], new Date(2026, 10, 9));
    expect(summary.previous.volume).toBe(1000);
    expect(summary.trend).toBe('none');
  });

  it('не дели на нула при първа седмица', () => {
    const summary = loadSummary([fullBodyWorkout], today);
    expect(summary.change).toBeNull();
    expect(summary.trend).toBe('none');
  });
});


function logged(id, date, items) {
  return { id, workout_date: date, workout_items: items.map(([exercise_id, repetitions, weight_kg, duration_minutes]) => ({ exercise_id, repetitions: repetitions ?? null, weight_kg: weight_kg ?? null, duration_minutes: duration_minutes ?? null })) };
}

const history = [
  logged('a', '2026-12-01', [['squat', 8, 40], ['squat', 8, 40], ['squat', 6, 40], ['pushups', 12], ['pushups', 10]]),
  logged('b', '2026-12-05', [['squat', 8, 42.5], ['squat', 8, 42.5], ['squat', 8, 42.5], ['run', null, null, 20]])
];

describe('estimatedOneRepMax (формула на Epley)', () => {
  it('изчислява максимум за едно повторение (ръчен пример 4)', () => {
    expect(estimatedOneRepMax(8, 42.5)).toBe(53.8);
    expect(estimatedOneRepMax(5, 100)).toBe(116.7);
  });

  it('връща самата тежест при едно повторение и 0 без тежест или повторения', () => {
    expect(estimatedOneRepMax(1, 100)).toBe(100);
    expect(estimatedOneRepMax(10, 0)).toBe(0);
    expect(estimatedOneRepMax(null, 50)).toBe(0);
    expect(estimatedOneRepMax('8', '42.5')).toBe(53.8);
  });
});

describe('exerciseSessions и personalRecords', () => {
  it('събира сериите на едно упражнение по тренировки, от най-старата', () => {
    const sessions = exerciseSessions(history, 'squat');
    expect(sessions.map((session) => [session.date, session.volume, session.maxWeight, session.bestOneRepMax])).toEqual([
      ['2026-12-01', 880, 40, 50.7],
      ['2026-12-05', 1020, 42.5, 53.8]
    ]);
    expect(exerciseSessions(history, 'missing')).toEqual([]);
  });

  it('намира рекордите и датата, на която са поставени', () => {
    const records = personalRecords(exerciseSessions(history, 'squat'));
    expect(records.maxWeight).toEqual({ value: 42.5, date: '2026-12-05', workoutId: 'b' });
    expect(records.bestOneRepMax.value).toBe(53.8);
    expect(records.volume.value).toBe(1020);
    expect(records.maxReps).toEqual({ value: 8, date: '2026-12-01', workoutId: 'a' });
    expect(records.minutes).toBeNull();
  });
});

describe('findNewRecords', () => {
  it('отчита нова най-голяма тежест и по-дълга продължителност', () => {
    const today = logged('c', '2026-12-08', [['squat', 5, 45], ['run', null, null, 25], ['pushups', 12], ['pushups', 12]]);
    expect(findNewRecords(history, today)).toEqual([
      { exerciseId: 'squat', key: 'maxWeight', value: 45, previous: 42.5 },
      { exerciseId: 'run', key: 'minutes', value: 25, previous: 20 }
    ]);
  });

  it('отчита повече повторения със същата тежест като нов изчислен максимум', () => {
    expect(findNewRecords(history, logged('c', '2026-12-08', [['squat', 10, 42.5]]))).toEqual([
      { exerciseId: 'squat', key: 'bestOneRepMax', value: 56.7, previous: 53.8 }
    ]);
  });

  it('не отчита рекорд при първото изпълнение, при равен резултат или от по-късни тренировки', () => {
    expect(findNewRecords(history, logged('c', '2026-12-08', [['newExercise', 8, 20], ['squat', 8, 42.5]]))).toEqual([]);
    expect(findNewRecords(history, logged('c', '2026-11-20', [['squat', 8, 41]]))).toEqual([]);
  });

  it('не сравнява тренировката със самата себе си при редакция', () => {
    expect(findNewRecords(history, logged('b', '2026-12-05', [['squat', 8, 45]]))).toEqual([
      { exerciseId: 'squat', key: 'maxWeight', value: 45, previous: 40 }
    ]);
  });
});

describe('nextStep (предложение за следващата тренировка)', () => {
  it('добавя 2,5 kg, когато всички серии с най-голямата тежест са изпълнени', () => {
    expect(nextStep(exerciseSessions(history, 'squat').at(-1))).toEqual({ kind: 'weight', weight: 45, reps: 8 });
  });

  it('предлага първо да се изравнят повторенията, когато са намалели', () => {
    expect(nextStep(exerciseSessions(history, 'squat')[0])).toEqual({ kind: 'even', weight: 40, reps: 8 });
    expect(nextStep(exerciseSessions(history, 'pushups')[0])).toEqual({ kind: 'even', weight: 0, reps: 12 });
  });

  it('добавя повторение без тежест и минута при продължителност', () => {
    const bodyweight = exerciseSessions([logged('x', '2026-12-01', [['pushups', 10], ['pushups', 10]])], 'pushups')[0];
    expect(nextStep(bodyweight)).toEqual({ kind: 'reps', weight: 0, reps: 11 });
    expect(nextStep(exerciseSessions(history, 'run')[0])).toEqual({ kind: 'minutes', minutes: 21 });
    expect(nextStep(undefined)).toBeNull();
  });
});

describe('постоянство и мускули (версия 3)', () => {
  const monday = new Date(2026, 11, 14);
  const on = (date, items = [{ exercise_id: 'squat', repetitions: 8, weight_kg: 40 }]) => ({ workout_date: date, workout_items: items });

  it('брои поредните седмици и не прекъсва поредицата заради текущата, още незавършена седмица', () => {
    const workouts = [on('2026-12-08'), on('2026-12-10'), on('2026-12-02'), on('2026-11-25'), on('2026-11-10')];
    expect(weekStreak(workouts, 1, monday)).toBe(3);
    expect(weekStreak(workouts, 2, monday)).toBe(1);
    expect(weekStreak([...workouts, on('2026-12-14')], 1, monday)).toBe(4);
    expect(weekStreak([], 3, monday)).toBe(0);
  });

  it('подрежда календара на 12 седмици от понеделник до неделя и отбелязва бъдещите дни', () => {
    const calendar = activityCalendar([on('2026-12-14'), on('2026-12-14'), on('2026-09-28'), on('2026-09-21')], 12, monday);
    expect(calendar).toHaveLength(12);
    expect(calendar[0][0].iso).toBe('2026-09-28');
    expect(calendar[0][0].count).toBe(1);
    expect(calendar[11][0]).toEqual({ iso: '2026-12-14', count: 2, future: false });
    expect(calendar[11][1].future).toBe(true);
  });

  it('брои сериите по мускули само за текущата седмица', () => {
    const muscles = { squat: ['quads', 'glutes'], bench: ['chest'] };
    const workouts = [
      on('2026-12-15', [{ exercise_id: 'squat' }, { exercise_id: 'squat' }, { exercise_id: 'bench' }]),
      on('2026-12-07', [{ exercise_id: 'bench' }])
    ];
    expect(muscleLoad(workouts, muscles, monday)).toEqual({ quads: 2, glutes: 2, chest: 1 });
    expect([0, 1, 4, 5, 9, 10].map(muscleLevel)).toEqual([0, 1, 1, 2, 2, 3]);
  });
});
