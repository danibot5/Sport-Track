// @vitest-environment jsdom
import { answer } from './dialog.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toIsoDate } from '../src/js/format.js';

const goals = [
  { id: 'g1', title: '3 тренировки седмично', goal_type: 'workouts_per_week', target_value: 3, unit: 'тренировки', due_date: null, completed: false },
  { id: 'g2', title: 'Обем 5000', goal_type: 'weekly_volume', target_value: 5000, unit: 'kg', due_date: null, completed: false },
  { id: 'g3', title: 'Пробягай 5 km', goal_type: 'custom', target_value: 5, unit: 'km', due_date: null, completed: true }
];
const workouts = [
  { id: 'w1', workout_date: toIsoDate(new Date()), workout_items: [{ exercise_id: 'squat', repetitions: 10, weight_kg: 50, duration_minutes: null }] }
];

vi.mock('../src/js/api.js', () => ({
  fetchGoals: vi.fn(async () => goals),
  fetchWorkouts: vi.fn(async () => workouts),
  fetchPlans: vi.fn(async () => []),
  fetchExercises: vi.fn(async () => [{ id: 'squat', name: 'Клек с щанга', muscles: ['quads', 'glutes'] }]),
  createGoal: vi.fn(async () => ({ id: 'g4' })),
  updateGoal: vi.fn(async () => ({ id: 'g1' })),
  setGoalCompleted: vi.fn(async () => ({ id: 'g1' })),
  deleteGoal: vi.fn(async () => null)
}));
vi.mock('../src/js/auth.js', () => ({ getUser: () => ({ id: 'u1' }), getDisplayName: () => 'Ани' }));

const api = await import('../src/js/api.js');
const { renderGoals } = await import('../src/js/views/goals.js');
const { renderDashboard } = await import('../src/js/views/dashboard.js');

const isCurrent = () => true;
const form = () => document.querySelector('#goal-form');
const submit = () => form().dispatchEvent(new Event('submit', { cancelable: true }));
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  document.body.innerHTML = '<main id="main"></main><div id="toast-region"></div>';
  vi.clearAllMocks();
  window.dispatchEvent(new Event('hashchange'));
});

describe('цели', () => {
  it('показва целите с напредък, изчислен от тренировките тази седмица', async () => {
    await renderGoals({ isCurrent });
    const bars = [...document.querySelectorAll('#goal-list [role="progressbar"]')].map((bar) => bar.getAttribute('aria-valuenow'));
    expect(bars).toEqual(['33', '10', '100']);
    expect(document.querySelector('#goal-list').textContent).toContain('500 от 5');
  });

  it('не записва цел с празно заглавие и нулева стойност', async () => {
    await renderGoals({ isCurrent });
    form().elements.goalType.value = 'custom';
    form().elements.targetValue.value = '0';
    submit();
    await flush();
    expect(api.createGoal).not.toHaveBeenCalled();
    expect(form().querySelector('[data-error-for="title"]').textContent).not.toBe('');
    expect(form().querySelector('[data-error-for="targetValue"]').textContent).not.toBe('');
  });

  it('създава цел и попълва мерната единица според вида', async () => {
    await renderGoals({ isCurrent });
    form().elements.title.value = 'Повече обем';
    form().elements.goalType.value = 'weekly_volume';
    form().elements.targetValue.value = '4000';
    submit();
    await flush();
    expect(api.createGoal).toHaveBeenCalledWith(expect.objectContaining({ title: 'Повече обем', goalType: 'weekly_volume', targetValue: '4000', unit: 'kg' }));
    expect(api.fetchGoals).toHaveBeenCalledTimes(2);
  });

  it('сама съставя името на целта и показва обобщение', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-suggest="3"]').click();
    expect(form().querySelector('.goal-preview').textContent).toContain('3 тренировки седмично');
    submit();
    await flush();
    expect(api.createGoal).toHaveBeenCalledWith(expect.objectContaining({ title: '3 тренировки седмично', goalType: 'workouts_per_week', targetValue: '3' }));
  });

  it('показва само нужните полета и предлага тежест над рекорда', async () => {
    await renderGoals({ isCurrent });
    expect(form().querySelector('#goal-exercise-field').hidden).toBe(true);
    form().querySelector('[value="exercise_weight"]').click();
    expect(form().querySelector('#goal-exercise-field').hidden).toBe(false);
    form().elements.exerciseId.value = 'squat';
    form().elements.exerciseId.dispatchEvent(new Event('input', { bubbles: true }));
    expect([...form().querySelectorAll('[data-suggest]')].map((chip) => chip.dataset.suggest)).toEqual(['52.5', '55', '60']);
    form().elements.targetValue.value = '50';
    submit();
    await flush();
    expect(api.createGoal).not.toHaveBeenCalled();
    expect(form().querySelector('[data-error-for="targetValue"]').textContent).toContain('50 kg');
    document.querySelector('[data-suggest="55"]').click();
    expect(form().querySelector('[data-error-for="targetValue"]').textContent).toBe('');
  });

  it('обяснява какво остава и кога седмичната цел е готова', async () => {
    api.fetchGoals.mockResolvedValueOnce([goals[0], { ...goals[0], id: 'g6', target_value: 1 }]);
    await renderGoals({ isCurrent });
    const [open, ready] = document.querySelectorAll('#goal-list .goal-item');
    expect(open.textContent).toContain('още 2 до неделя');
    expect(ready.textContent).toContain('Готово тази седмица');
  });

  it('редактира избраната цел по нейния id', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-edit="g3"]').click();
    expect(form().elements.title.value).toBe('Пробягай 5 km');
    form().elements.title.value = 'Пробягай 10 km';
    submit();
    await flush();
    expect(api.updateGoal).toHaveBeenCalledWith('g3', expect.objectContaining({ title: 'Пробягай 10 km', unit: 'km' }));
    expect(api.createGoal).not.toHaveBeenCalled();
  });

  it('запазва режима на редакция при повторно изчертаване (смяна на езика)', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-edit="g3"]').click();
    await renderGoals({ isCurrent });
    expect(document.querySelector('#goal-form-card').hidden).toBe(false);
    submit();
    await flush();
    expect(api.updateGoal).toHaveBeenCalledWith('g3', expect.anything());
  });

  it('отбелязва цел като изпълнена', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-toggle="g1"]').click();
    await flush();
    expect(api.setGoalCompleted).toHaveBeenCalledWith('g1', true);
  });

  it('изтрива само след потвърждение', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-delete="g2"]').click();
    answer(false);
    await flush();
    expect(api.deleteGoal).not.toHaveBeenCalled();
    document.querySelector('[data-delete="g2"]').click();
    expect(document.querySelector('dialog.ask').textContent).toContain('Изтрий');
    answer(true);
    await flush();
    expect(api.deleteGoal).toHaveBeenCalledWith('g2');
  });

  it('филтрира по състояние', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-filter="completed"]').click();
    expect(document.querySelectorAll('#goal-list .goal-item')).toHaveLength(1);
    document.querySelector('[data-filter="all"]').click();
    expect(document.querySelectorAll('#goal-list .goal-item')).toHaveLength(3);
  });
});

describe('табло', () => {
  it('показва обема за седмицата и сравнението с миналата от алгоритъма', async () => {
    await renderDashboard({ isCurrent });
    const text = document.querySelector('#main').textContent;
    expect(text).toContain('Обем тази седмица');
    expect(text).toContain('500');
    expect(text).toContain('Няма база за сравнение');
  });

  it('показва „Първи стъпки“, докато не са направени тренировка, план и цел', async () => {
    await renderDashboard({ isCurrent });
    const steps = [...document.querySelectorAll('.start-steps li')];
    expect(steps.map((step) => step.classList.contains('is-done'))).toEqual([true, false, true]);
    expect(document.querySelector('.start-card').textContent).toContain('2 от 3');

    api.fetchPlans.mockResolvedValueOnce([{ id: 'p1', name: 'План', plan_items: [{ id: 'i1' }] }]);
    await renderDashboard({ isCurrent });
    expect(document.querySelector('.start-card')).toBeNull();
  });
});

describe('скрита форма', () => {
  it('показва формата за цел само след натискане на бутона и я скрива при отказ', async () => {
    await renderGoals({ isCurrent });
    const card = document.querySelector('#goal-form-card');
    expect(card.hidden).toBe(true);
    document.querySelector('[data-open-form]').click();
    expect(card.hidden).toBe(false);
    expect(document.querySelector('[data-open-form]').hidden).toBe(true);
    document.querySelector('[data-cancel-edit]').click();
    expect(card.hidden).toBe(true);
  });
});

describe('цел по упражнение и баланс на мускулите', () => {
  it('изчислява напредъка към цел „Тежест на упражнение“ от личния рекорд', async () => {
    api.fetchGoals.mockResolvedValueOnce([
      { id: 'g5', title: 'Клек 100 kg', goal_type: 'exercise_weight', exercise_id: 'squat', target_value: 100, unit: 'kg', due_date: null, completed: false }
    ]);
    await renderGoals({ isCurrent });
    const item = document.querySelector('#goal-list .goal-item');
    expect(item.textContent).toContain('Клек с щанга');
    expect(item.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('50');
  });

  it('изпраща избраното упражнение при нова цел по упражнение', async () => {
    await renderGoals({ isCurrent });
    document.querySelector('[data-open-form]').click();
    const goalForm = document.querySelector('#goal-form');
    goalForm.elements.title.value = 'Клек 100 kg';
    goalForm.elements.goalType.value = 'exercise_weight';
    goalForm.elements.targetValue.value = '100';
    goalForm.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(api.createGoal).not.toHaveBeenCalled();
    expect(goalForm.querySelector('[data-error-for="exerciseId"]').textContent).not.toBe('');
    goalForm.elements.exerciseId.value = 'squat';
    goalForm.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(api.createGoal).toHaveBeenCalledWith(expect.objectContaining({ goalType: 'exercise_weight', exerciseId: 'squat', unit: 'kg' })));
  });

  it('оцветява мускулите на таблото според сериите тази седмица', async () => {
    await renderDashboard({ isCurrent });
    expect(document.querySelector('.muscle-week [data-muscle="quads"]').dataset.level).toBe('1');
    expect(document.querySelector('.muscle-week [data-muscle="chest"]').dataset.level).toBeUndefined();
    expect(document.querySelector('.muscle-week').textContent).toContain('гърди');
  });
});
