// @vitest-environment jsdom
import { answer } from './dialog.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ role: 'admin' }));
const squat = { id: 'squat', user_id: null, name: 'Клек с щанга', category: 'strength', uses_weight: true, muscles: ['quads'] };
const own = { id: 'own', user_id: 'a1', name: 'Мое упражнение', category: 'other', uses_weight: false, muscles: [] };
const template = {
  id: 't1',
  name: 'Вкъщи без уреди',
  description: 'Без уреди.',
  plan_items: [{ id: 'i1', position: 1, target_sets: 3, target_reps: 10, target_weight_kg: null, target_duration_minutes: null, exercise: squat }]
};

vi.mock('../src/js/api.js', () => ({
  fetchAdminStats: vi.fn(async () => ({ users: 5, active_users: 2, workouts: 12, recent_workouts: 4, shared_exercises: 13, templates: 3, top_exercises: [{ name: '<b>Клек</b>', sets: 8 }] })),
  fetchCategories: vi.fn(async () => [{ id: 'strength', name_bg: 'Сила', name_en: 'Strength' }]),
  fetchProfiles: vi.fn(async () => [
    { id: 'a1', display_name: 'Админ', role: 'admin', created_at: '2026-12-01T10:00:00Z' },
    { id: 'u1', display_name: 'Ани', role: 'user', created_at: '2026-12-02T10:00:00Z' }
  ]),
  fetchExercises: vi.fn(async () => [squat, own]),
  fetchWorkouts: vi.fn(async () => []),
  fetchPlans: vi.fn(async () => []),
  fetchTemplates: vi.fn(async () => [template]),
  fetchPlan: vi.fn(async () => template),
  createCategory: vi.fn(async () => ({})),
  updateCategory: vi.fn(async () => ({})),
  deleteCategory: vi.fn(async () => null),
  setUserRole: vi.fn(async () => null),
  createExercise: vi.fn(async (values) => ({ ...squat, id: 'new', name: values.name })),
  updateExercise: vi.fn(),
  deleteExercise: vi.fn(),
  createPlan: vi.fn(async () => ({ id: 'p9' })),
  updatePlan: vi.fn(),
  deletePlan: vi.fn()
}));
vi.mock('../src/js/auth.js', () => ({ getUser: () => ({ id: 'a1' }), getProfile: () => ({ id: 'a1', role: session.role }) }));

const api = await import('../src/js/api.js');
const { renderAdmin } = await import('../src/js/views/admin.js');
const { renderPlans } = await import('../src/js/views/plans.js');
const { categorySlug } = await import('../src/js/categories.js');

const open = (...params) => renderAdmin({ params, isCurrent: () => true });
const submit = (selector) => document.querySelector(selector).dispatchEvent(new Event('submit', { cancelable: true }));

beforeEach(() => {
  document.body.innerHTML = '<main id="main"></main><div id="toast-region"></div>';
  window.location.hash = '';
  session.role = 'admin';
  vi.clearAllMocks();
});

describe('админ панел', () => {
  it('отказва достъп на обикновен потребител на всеки раздел, без да чете данни', async () => {
    session.role = 'user';
    for (const tab of [undefined, 'exercises', 'categories', 'templates', 'users']) {
      await open(tab);
      expect(document.body.textContent).toContain('само за администратори');
    }
    Object.values(api).forEach((call) => expect(call).not.toHaveBeenCalled());
  });

  it('показва обобщението и екранира имената', async () => {
    await open();
    expect([...document.querySelectorAll('.stat-value')].map((node) => node.textContent)).toEqual(['5', '12', '13', '3']);
    expect(document.querySelector('.list-item-title').textContent).toBe('<b>Клек</b>');
  });

  it('показва само общите упражнения, търси по име и създава общо упражнение', async () => {
    await open('exercises');
    expect(document.querySelector('#exercise-list').textContent).not.toContain('Мое упражнение');
    expect(document.querySelector('[data-edit="squat"]')).not.toBeNull();
    const search = document.querySelector('#exercise-search');
    search.value = 'планк';
    search.dispatchEvent(new Event('input'));
    expect(document.querySelectorAll('.exercise-item')).toHaveLength(0);
    search.value = '';
    search.dispatchEvent(new Event('input'));
    document.querySelector('#exercise-form').elements.name.value = 'Странични повдигания';
    submit('#exercise-form');
    await vi.waitFor(() => expect(api.createExercise).toHaveBeenCalledOnce());
    expect(api.createExercise.mock.calls[0][1]).toBeNull();
  });

  it('проверява категорията и я записва с двете имена', async () => {
    await open('categories');
    submit('#category-form');
    expect(api.createCategory).not.toHaveBeenCalled();
    const form = document.querySelector('#category-form');
    form.elements.nameBg.value = 'Баланс';
    form.elements.nameEn.value = 'Баланс';
    submit('#category-form');
    expect(document.querySelector('[data-error-for="nameEn"]').textContent).toContain('латински');
    form.elements.nameEn.value = 'Balance';
    submit('#category-form');
    await vi.waitFor(() => expect(api.createCategory).toHaveBeenCalledWith({ nameBg: 'Баланс', nameEn: 'Balance' }));
    expect(categorySlug('  Balance & Core! ')).toBe('balance-core');
  });

  it('изтрива категория само след потвърждение', async () => {
    await open('categories');
    document.querySelector('[data-delete="strength"]').click();
    answer(false);
    await Promise.resolve();
    expect(api.deleteCategory).not.toHaveBeenCalled();
    document.querySelector('[data-delete="strength"]').click();
    answer(true);
    await vi.waitFor(() => expect(api.deleteCategory).toHaveBeenCalledWith('strength'));
  });

  it('сменя роля след потвърждение, но не и собствената', async () => {
    await open('users');
    expect(document.querySelector('[data-user="a1"]')).toBeNull();
    document.querySelector('[data-user="u1"]').click();
    answer(true);
    await vi.waitFor(() => expect(api.setUserRole).toHaveBeenCalledWith('u1', 'admin'));
    await vi.waitFor(() => expect(document.querySelectorAll('.badge-primary')).toHaveLength(2));
  });

  it('формата за шаблон предлага само общи упражнения и го записва без собственик', async () => {
    window.location.hash = '#/admin/templates/new';
    await open('templates', 'new');
    const select = document.querySelector('[data-field="exerciseId"]');
    expect([...select.options].map((option) => option.value)).toEqual(['', 'squat']);
    document.querySelector('#plan-name').value = 'Нов шаблон';
    select.value = 'squat';
    document.querySelector('[data-field="targetReps"]').value = '8';
    submit('#plan-form');
    await vi.waitFor(() => expect(api.createPlan).toHaveBeenCalledOnce());
    expect(api.createPlan.mock.calls[0][1]).toBeNull();
    await vi.waitFor(() => expect(window.location.hash).toBe('#/admin/templates'));
  });
});

describe('шаблони за потребителя', () => {
  it('копира шаблон като собствен план', async () => {
    await renderPlans({ params: [], isCurrent: () => true });
    document.querySelector('[data-copy="t1"]').click();
    await vi.waitFor(() => expect(api.createPlan).toHaveBeenCalledOnce());
    const [plan, owner] = api.createPlan.mock.calls[0];
    expect(owner).toBeUndefined();
    expect(plan).toMatchObject({ name: 'Вкъщи без уреди', items: [{ exerciseId: 'squat', targetSets: 3, targetReps: 10 }] });
  });
});
