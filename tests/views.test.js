// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const exercises = [
  { id: 'squat', user_id: null, name: 'Клек с щанга', category: 'strength', uses_weight: true, muscles: ['quads', 'glutes'] },
  { id: 'own', user_id: 'u1', name: 'Мое упражнение', category: 'other', uses_weight: true, muscles: ['abs'] }
];
const plan = {
  id: 'p1',
  name: 'Цяло тяло А',
  description: '',
  plan_items: [{ id: 'i1', position: 1, target_sets: 3, target_reps: 8, target_weight_kg: 40, target_duration_minutes: null, exercise: exercises[0] }]
};

vi.mock('../src/js/api.js', () => ({
  fetchExercises: vi.fn(async () => exercises),
  fetchPlans: vi.fn(async () => [plan]),
  fetchTemplates: vi.fn(async () => []),
  fetchCategories: vi.fn(async () => []),
  fetchPlan: vi.fn(async (id) => (id === 'p1' ? plan : null)),
  fetchWorkout: vi.fn(async () => null),
  fetchWorkouts: vi.fn(async () => []),
  fetchGoals: vi.fn(async () => []),
  setGoalCompleted: vi.fn(async () => ({})),
  createWorkout: vi.fn(async () => ({ id: 'w1' })),
  updateWorkout: vi.fn(),
  deleteWorkout: vi.fn(),
  createExercise: vi.fn(),
  deleteExercise: vi.fn(),
  updateExercise: vi.fn(async (id, values) => ({ ...exercises[1], name: values.name })),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
  deletePlan: vi.fn()
}));
vi.mock('../src/js/auth.js', () => ({ getUser: () => ({ id: 'u1' }) }));

const api = await import('../src/js/api.js');
const { liveRecord, logPlan, renderWorkouts, storedDraft } = await import('../src/js/views/workouts.js');
const { renderExercises } = await import('../src/js/views/exercises.js');
const { renderPlans } = await import('../src/js/views/plans.js');

vi.mock('../src/js/charts.js', () => ({ drawChart: vi.fn() }));

const isCurrent = () => true;

beforeEach(() => {
  document.body.innerHTML = '<main id="main"></main><div id="toast-region"></div>';
  window.location.hash = '';
  vi.clearAllMocks();
});

describe('форма за тренировка', () => {
  it('попълва сериите от плана и показва обема (#32)', async () => {
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    const rows = document.querySelectorAll('[data-row]');
    expect(rows).toHaveLength(3);
    expect(rows[0].querySelector('[data-field="exerciseId"]').value).toBe('squat');
    expect(document.querySelector('#workout-title').value).toBe('Цяло тяло А');
    expect(document.querySelector('#workout-plan').value).toBe('p1');
    expect(document.querySelector('#workout-volume').textContent).toContain('960');
  });

  it('не записва невалидна серия и показва грешката до нея', async () => {
    window.location.hash = '#/workouts/new';
    await renderWorkouts({ params: ['new'], isCurrent });
    document.querySelector('#workout-title').value = 'Тест';
    document.querySelector('#workout-form').dispatchEvent(new Event('submit', { cancelable: true }));
    expect(api.createWorkout).not.toHaveBeenCalled();
    expect(document.querySelector('[data-row-error]').textContent).toContain('Изберете упражнение.');
  });

  it('записва коректна тренировка', async () => {
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    document.querySelector('#workout-form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(api.createWorkout).toHaveBeenCalledOnce());
    expect(api.createWorkout.mock.calls[0][0].sets).toHaveLength(3);
  });

  it('изключва тежестта за упражнение без тежест', async () => {
    exercises.push({ id: 'run', user_id: null, name: 'Бягане', category: 'cardio', uses_weight: false, muscles: ['quads'] });
    try {
      window.location.hash = '#/workouts/new/weightless';
      await renderWorkouts({ params: ['new', 'p1'], isCurrent });
      const row = document.querySelector('[data-row]');
      const select = row.querySelector('[data-field="exerciseId"]');
      const weight = row.querySelector('[data-field="weightKg"]');
      expect(weight.disabled).toBe(false);
      select.value = 'run';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      expect(weight.value).toBe('');
      expect(weight.disabled).toBe(true);
    } finally {
      exercises.pop();
    }
  });

  it('показва съобщение за несъществуващ план', async () => {
    await renderWorkouts({ params: ['new', 'missing'], isCurrent });
    expect(document.querySelector('#workout-form')).toBeNull();
    expect(document.body.textContent).toContain('Планът не е намерен');
  });
});

describe('последния път и рекорди', () => {
  const pastWorkout = {
    id: 'old', plan_id: 'p1', title: 'Цяло тяло А', workout_date: '2026-12-01',
    workout_items: [
      { exercise_id: 'squat', repetitions: 8, weight_kg: 40, duration_minutes: null },
      { exercise_id: 'squat', repetitions: 8, weight_kg: 40, duration_minutes: null }
    ]
  };

  it('показва какво е направено последния път и предлага следваща стъпка', async () => {
    api.fetchWorkouts.mockResolvedValueOnce([pastWorkout]);
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    const panel = document.querySelector('#last-time');
    expect(panel.textContent).toContain('2 × 8 повт. @ 40 kg');
    expect(panel.textContent).toContain('42,5 kg × 8 повт.');
  });

  it('празнува нов личен рекорд след запис и се затваря с Esc', async () => {
    api.fetchWorkouts.mockResolvedValueOnce([pastWorkout]);
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    document.querySelectorAll('[data-field="weightKg"]').forEach((input) => { input.value = '45'; });
    document.querySelector('#workout-date').value = '2026-12-08';
    document.querySelector('#workout-form').dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(document.querySelector('.celebrate [role="dialog"]')).not.toBeNull());
    const dialog = document.querySelector('.celebrate');
    expect(dialog.querySelector('.celebrate-value').textContent).toBe('45 kg');
    expect(dialog.querySelector('.celebrate-name').textContent).toBe('Клек с щанга');
    expect(dialog.textContent).toContain('Предишният беше 40 kg');
    expect(dialog.querySelectorAll('[data-muscle].on')).toHaveLength(2);
    expect(document.activeElement).toBe(dialog.querySelector('[data-celebrate-close]'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('.celebrate')).toBeNull();
  });

  it('страницата на упражнение показва рекорди, предложение, история и плановете с него', async () => {
    api.fetchWorkouts.mockResolvedValueOnce([pastWorkout]);
    const { renderExercises } = await import('../src/js/views/exercises.js');
    await renderExercises({ params: ['squat'], isCurrent });
    const text = document.body.textContent;
    expect(document.querySelector('h1').textContent).toBe('Клек с щанга');
    expect(text).toContain('Най-голяма тежест');
    expect(text).toContain('42,5 kg × 8 повт.');
    expect(document.querySelector('a[href="#/workouts/old"]')).not.toBeNull();
    expect(document.querySelector('a[href="#/plans/p1"]')).not.toBeNull();
    const { drawChart } = await import('../src/js/charts.js');
    await vi.waitFor(() => expect(drawChart).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), expect.objectContaining({ values: [50.7] })));
  });
});

describe('повторение, трудност и цели', () => {
  const done = {
    id: 'w9', plan_id: 'p1', title: 'Сила', workout_date: '2026-12-01', notes: 'стара бележка', rpe: 7, plan: { name: 'Цяло тяло А' },
    workout_items: [{ id: 'x1', set_number: 1, repetitions: 5, weight_kg: 60, duration_minutes: null, exercise: { id: 'squat', name: 'Клек с щанга' } }]
  };

  it('„Повтори“ попълва серии и план от старата тренировка с днешна дата и без бележки', async () => {
    api.fetchWorkout.mockResolvedValueOnce(done);
    window.location.hash = '#/workouts/repeat/w9';
    await renderWorkouts({ params: ['repeat', 'w9'], isCurrent });
    const form = document.querySelector('#workout-form');
    expect(form.elements.title.value).toBe('Сила');
    expect(form.elements.planId.value).toBe('p1');
    expect(form.elements.notes.value).toBe('');
    expect(form.elements.workoutDate.value).not.toBe('2026-12-01');
    expect(document.querySelector('[data-field="weightKg"]').value).toBe('60');
  });

  it('записва трудността и отбелязва изпълнена цел по упражнение', async () => {
    api.fetchGoals.mockResolvedValueOnce([{ id: 'g1', title: 'Клек 45 kg', goal_type: 'exercise_weight', exercise_id: 'squat', target_value: 45, completed: false }]);
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    const form = document.querySelector('#workout-form');
    form.elements.rpe.value = '8';
    document.querySelectorAll('[data-field="weightKg"]').forEach((input) => { input.value = '45'; });
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(api.createWorkout).toHaveBeenCalledWith(expect.objectContaining({ rpe: '8' })));
    await vi.waitFor(() => expect(api.setGoalCompleted).toHaveBeenCalledWith('g1', true));
    expect(document.querySelector('#toast-region').textContent).toContain('Целта е изпълнена: Клек 45 kg');
  });

  it('таймерът за почивка започва и спира', async () => {
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    document.querySelector('[data-rest="90"]').click();
    expect(document.querySelector('[data-rest-time]').textContent).toMatch(/^1:(30|29)$/);
    document.querySelector('[data-rest-stop]').click();
    expect(document.querySelector('[data-rest-time]').textContent).toBe('');
  });
});

describe('филтър по мускул', () => {
  it('показва само упражненията за избрания мускул и се маха с „Покажи всички“', async () => {
    await renderExercises({ isCurrent });
    expect(document.querySelectorAll('#exercise-list .exercise-item')).toHaveLength(2);
    document.querySelector('#muscle-filter [data-muscle="quads"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.querySelectorAll('#exercise-list .exercise-item')).toHaveLength(1);
    expect(document.querySelector('#muscle-filter').textContent).toContain('предно бедро');
    expect(document.querySelector('#muscle-filter [data-muscle="quads"]').getAttribute('aria-pressed')).toBe('true');
    document.querySelector('[data-clear-muscle]').click();
    expect(document.querySelectorAll('#exercise-list .exercise-item')).toHaveLength(2);
  });

  it('работи и от клавиатурата', async () => {
    await renderExercises({ isCurrent });
    document.querySelector('#muscle-filter [data-muscle="abs"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect([...document.querySelectorAll('#exercise-list .list-item-title')].map((node) => node.textContent)).toEqual(['Мое упражнение']);
    document.querySelector('[data-clear-muscle]').click();
  });
});

describe('страница на план', () => {
  it('свързва плана с упражненията, мускулите и тренировките по него', async () => {
    api.fetchWorkouts.mockResolvedValueOnce([
      { id: 'w1', plan_id: 'p1', title: 'Цяло тяло А', workout_date: '2026-12-12', workout_items: [{ repetitions: 8, weight_kg: 40 }] },
      { id: 'w2', plan_id: null, title: 'Друга', workout_date: '2026-12-10', workout_items: [] }
    ]);
    await renderPlans({ params: ['p1'], isCurrent });
    expect(document.querySelector('h1').textContent).toBe('Цяло тяло А');
    expect(document.querySelector('a[href="#/workouts/new/p1"]')).not.toBeNull();
    expect(document.querySelector('a[href="#/plans/p1/edit"]')).not.toBeNull();
    expect([...document.querySelectorAll('.list a')].map((link) => link.getAttribute('href'))).toEqual(['#/workouts/w1']);
    expect([...document.querySelectorAll('[data-muscle].on')].map((node) => node.dataset.muscle)).toEqual(expect.arrayContaining(['quads', 'glutes']));
  });

  it('показва съобщение за непознат план', async () => {
    await renderPlans({ params: ['missing'], isCurrent });
    expect(document.body.textContent).toContain('Планът не е намерен');
  });
});

describe('упражнения', () => {
  it('позволява редакция само на собствените упражнения (#34)', async () => {
    await renderExercises({ isCurrent });
    const editButtons = document.querySelectorAll('[data-edit]');
    expect(editButtons).toHaveLength(1);
    expect(editButtons[0].dataset.edit).toBe('own');

    editButtons[0].click();
    const form = document.querySelector('#exercise-form');
    expect(form.elements.name.value).toBe('Мое упражнение');
    form.elements.name.value = 'Ново име';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(api.updateExercise).toHaveBeenCalledWith('own', expect.objectContaining({ name: 'Ново име' })));
  });

  it('записва избраните мускули и ги показва в списъка и при редакция', async () => {
    api.createExercise.mockResolvedValueOnce({ id: 'new', user_id: 'u1', name: 'Скок на място', category: 'other', uses_weight: false, muscles: ['quads', 'calves'] });
    await renderExercises({ isCurrent });
    const form = document.querySelector('#exercise-form');
    form.elements.name.value = 'Скок на място';
    form.elements['muscle-quads'].checked = true;
    form.elements['muscle-calves'].checked = true;
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(api.createExercise).toHaveBeenCalledWith(expect.objectContaining({ muscles: ['quads', 'calves'] }), 'u1'));
    await vi.waitFor(() => expect(document.querySelectorAll('#exercise-list [data-muscle="calves"].on')).toHaveLength(2));
    expect(form.elements['muscle-quads'].checked).toBe(false);

    document.querySelector('[data-edit="own"]').click();
    expect(form.elements['muscle-abs'].checked).toBe(true);
    expect(form.elements['muscle-chest'].checked).toBe(false);
    document.querySelector('[data-cancel-edit]').click();
  });

  it('не създава упражнение с името на общо упражнение, но позволява редакция без смяна на името', async () => {
    await renderExercises({ isCurrent });
    const form = document.querySelector('#exercise-form');
    api.createExercise.mockClear();
    api.updateExercise.mockClear();
    form.elements.name.value = 'клек с щанга';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(form.querySelector('[data-error-for="name"]').textContent).not.toBe('');
    expect(api.createExercise).not.toHaveBeenCalled();

    document.querySelector('[data-edit="own"]').click();
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(api.updateExercise).toHaveBeenCalledWith('own', expect.objectContaining({ name: 'Мое упражнение' })));
  });

  it('запазва режима на редакция при повторно изчертаване (смяна на езика)', async () => {
    await renderExercises({ isCurrent });
    document.querySelector('[data-edit="own"]').click();
    await renderExercises({ isCurrent });
    expect(document.querySelector('#exercise-form-card').hidden).toBe(false);
    expect(document.querySelector('#exercise-form-title').textContent).toBe('Редактиране на упражнение');
    document.querySelector('[data-cancel-edit]').click();
    await renderExercises({ isCurrent });
    expect(document.querySelector('#exercise-form-card').hidden).toBe(true);
    expect(document.querySelector('[data-open-form]').hidden).toBe(false);
  });
});

describe('списък с тренировки', () => {
  it('показва по 6 седмици и добавя още с „Покажи по-старите“', async () => {
    const weeks = Array.from({ length: 8 }, (_, index) => ({
      id: `w${index}`, plan_id: null, title: `Тренировка ${index}`,
      workout_date: new Date(Date.UTC(2026, 11, 14 - index * 7)).toISOString().slice(0, 10),
      workout_items: []
    }));
    api.fetchWorkouts.mockResolvedValueOnce(weeks);
    await renderWorkouts({ params: [], isCurrent });
    expect(document.querySelectorAll('.week-group')).toHaveLength(6);
    document.querySelector('[data-show-more]').click();
    expect(document.querySelectorAll('.week-group')).toHaveLength(8);
    expect(document.querySelector('[data-show-more]')).toBeNull();
  });
});

describe('„Направих го“ на таблото', () => {
  it('записва плана като днешна тренировка с планираните серии, а при непълен план не записва нищо', async () => {
    const context = { exercises, history: [], goals: [] };
    expect(await logPlan(plan, context)).toEqual({ id: 'w1' });
    const saved = api.createWorkout.mock.calls[0][0];
    expect(saved).toMatchObject({ title: 'Цяло тяло А', planId: 'p1' });
    expect(saved.sets).toHaveLength(3);
    expect(saved.sets[0]).toMatchObject({ exerciseId: 'squat', repetitions: 8, weightKg: 40 });
    const empty = { ...plan, plan_items: [{ ...plan.plan_items[0], target_reps: null }] };
    expect(await logPlan(empty, context)).toBeNull();
    expect(api.createWorkout).toHaveBeenCalledOnce();
  });
});

describe('тренировка на живо', () => {
  const history = [{ id: 'old', workout_date: '2026-12-01', workout_items: [{ exercise_id: 'squat', repetitions: 8, weight_kg: 80, duration_minutes: null }] }];

  it('показва рекорд само когато серията надминава досегашното', () => {
    expect(liveRecord(history, '2026-12-23', { exerciseId: 'squat', repetitions: '8', weightKg: '80' })).toBeNull();
    expect(liveRecord(history, '2026-12-23', { exerciseId: 'squat', repetitions: '5', weightKg: '82.5' })).toMatchObject({ key: 'maxWeight', value: 82.5, previous: 80 });
    expect(liveRecord([], '2026-12-23', { exerciseId: 'squat', repetitions: '5', weightKg: '100' })).toBeNull();
  });

  it('непопълнена серия не се отмята; черновата и отметките се пазят, но не след 12 часа', async () => {
    localStorage.clear();
    window.location.hash = '#/workouts/new/p1';
    await renderWorkouts({ params: ['new', 'p1'], isCurrent });
    const first = document.querySelector('[data-row]');
    const reps = first.querySelector('[data-field="repetitions"]');
    reps.value = '';
    reps.dispatchEvent(new Event('input', { bubbles: true }));
    first.querySelector('[data-done]').click();
    expect(first.classList.contains('is-done')).toBe(false);
    expect(first.querySelector('[data-row-error]').textContent).not.toBe('');
    reps.value = '8';
    reps.dispatchEvent(new Event('input', { bubbles: true }));
    first.querySelector('[data-done]').click();
    expect(first.classList.contains('is-done')).toBe(true);
    const saved = storedDraft('#/workouts/new/p1');
    expect(saved.values.sets[0].done).toBe('1');
    expect(document.querySelector('[data-set-progress-text]').textContent).toContain('1');
    expect(storedDraft('#/workouts/new')).toBeNull();
    expect(storedDraft('#/workouts/new/p1', Date.now() + 13 * 3600000)).toBeNull();
    await renderWorkouts({ params: [], isCurrent });
    expect(storedDraft('#/workouts/new/p1')).toBeNull();
  });
});
