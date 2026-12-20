// @vitest-environment jsdom
// Търсене и филтър по план в „Тренировки“ (#94).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const workouts = [
  { id: 'w1', title: 'Цяло тяло А', workout_date: '2026-12-16', plan_id: 'p1', plan: { name: 'Цяло тяло А' }, workout_items: [] },
  { id: 'w2', title: 'Кардио и издръжливост', workout_date: '2026-12-14', plan_id: null, plan: null, workout_items: [] },
  { id: 'w3', title: 'Сила и техника', workout_date: '2026-12-02', plan_id: 'p2', plan: { name: 'Сила' }, workout_items: [] },
  { id: 'w4', title: 'Цяло тяло Б', workout_date: '2026-11-30', plan_id: 'p1', plan: { name: 'Цяло тяло А' }, workout_items: [] }
];

vi.mock('../src/js/api.js', () => ({
  fetchWorkouts: vi.fn(async () => workouts),
  fetchExercises: vi.fn(async () => [])
}));
vi.mock('../src/js/auth.js', () => ({ getUser: () => ({ id: 'u1' }) }));
vi.mock('../src/js/charts.js', () => ({ drawChart: vi.fn() }));

const { filterWorkouts, groupByWeek, workoutPlans } = await import('../src/js/stats.js');
const { renderWorkouts } = await import('../src/js/views/workouts.js');

const ids = (list) => list.map((workout) => workout.id);

describe('filterWorkouts', () => {
  it('без филтър връща всички тренировки', () => {
    expect(ids(filterWorkouts(workouts))).toEqual(['w1', 'w2', 'w3', 'w4']);
    expect(ids(filterWorkouts(workouts, { query: '   ', planId: '' }))).toEqual(['w1', 'w2', 'w3', 'w4']);
  });

  it('търси без значение на главни и малки букви', () => {
    expect(ids(filterWorkouts(workouts, { query: 'КАРДИО' }))).toEqual(['w2']);
    expect(ids(filterWorkouts(workouts, { query: 'цяло ТЯЛО' }))).toEqual(['w1', 'w4']);
  });

  it('намира думите в произволен ред', () => {
    expect(ids(filterWorkouts(workouts, { query: 'техника сила' }))).toEqual(['w3']);
  });

  it('филтрира само по план и показва тренировките без план отделно', () => {
    expect(ids(filterWorkouts(workouts, { planId: 'p1' }))).toEqual(['w1', 'w4']);
    expect(ids(filterWorkouts(workouts, { planId: 'none' }))).toEqual(['w2']);
  });

  it('съчетава търсене и план', () => {
    expect(ids(filterWorkouts(workouts, { query: 'б', planId: 'p1' }))).toEqual(['w4']);
  });

  it('връща празен списък, когато нищо не съвпада', () => {
    expect(filterWorkouts(workouts, { query: 'плуване' })).toEqual([]);
    expect(filterWorkouts(workouts, { query: 'кардио', planId: 'p1' })).toEqual([]);
  });

  it('след филтъра остават само седмиците с резултати', () => {
    const weeks = groupByWeek(filterWorkouts(workouts, { planId: 'p1' }));
    expect(weeks.map((week) => week.weekStart)).toEqual(['2026-12-14', '2026-11-30']);
  });

  it('намира преведено демо заглавие и по българското му име', () => {
    const translated = [{ id: 'w9', title: 'Strength and technique', workout_date: '2026-12-02', plan_id: null, workout_items: [] }];
    expect(ids(filterWorkouts(translated, { query: 'сила' }))).toEqual(['w9']);
    expect(ids(filterWorkouts(translated, { query: 'technique' }))).toEqual(['w9']);
  });

  it('предлага само плановете с тренировки, по азбучен ред', () => {
    expect(workoutPlans(workouts)).toEqual([{ id: 'p2', name: 'Сила' }, { id: 'p1', name: 'Цяло тяло А' }]);
  });
});

describe('екран „Тренировки“ с търсене', () => {
  const titles = () => [...document.querySelectorAll('.list-item-title')].map((node) => node.textContent);
  const type = (value) => {
    const input = document.querySelector('#workout-search');
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  const pickPlan = (value) => {
    const select = document.querySelector('#workout-plan-filter');
    select.value = value;
    select.dispatchEvent(new Event('change'));
  };

  beforeEach(async () => {
    document.body.innerHTML = '<main id="main"></main><div id="toast-region"></div>';
    await renderWorkouts({ params: [], isCurrent: () => true });
    // Филтърът се пази между изчертаванията, затова го нулираме преди всеки тест.
    type('');
    pickPlan('');
  });

  it('филтрира при писане и казва колко са показани', () => {
    expect(titles()).toHaveLength(4);
    type('цяло');
    expect(titles()).toEqual(['Цяло тяло А', 'Цяло тяло Б']);
    expect(document.querySelector('#workout-count').textContent).toBe('Показани 2 от 4');
  });

  it('филтрира по план от падащото меню', () => {
    const select = document.querySelector('#workout-plan-filter');
    expect([...select.options].map((option) => option.value)).toEqual(['', 'p2', 'p1', 'none']);
    pickPlan('none');
    expect(titles()).toEqual(['Кардио и издръжливост']);
  });

  it('при липса на резултати показва съобщение и бутон за изчистване', () => {
    type('плуване');
    expect(titles()).toEqual([]);
    expect(document.querySelector('.empty').textContent).toBe('Няма тренировки, които отговарят на търсенето.');
    document.querySelector('[data-clear-filters]').click();
    expect(document.querySelector('#workout-search').value).toBe('');
    expect(titles()).toHaveLength(4);
  });

  it('запазва търсенето, когато екранът се изчертае отново (например при смяна на езика)', async () => {
    type('сила');
    await renderWorkouts({ params: [], isCurrent: () => true });
    expect(document.querySelector('#workout-search').value).toBe('сила');
    expect(titles()).toEqual(['Сила и техника']);
  });
});
