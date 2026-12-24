// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import algorithmSource from '../src/js/algorithm.js?raw';
import remindersSource from '../src/js/reminders.js?raw';
import statsSource from '../src/js/stats.js?raw';
import { ALGORITHMS, algo, allowAlgorithms, extractFunction, initAlgorithms } from '../src/js/algoInspector.js';
import { renderAlgorithms } from '../src/js/views/algorithms.js';

const session = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../src/js/auth.js', () => ({ getProfile: () => ({ role: session.role }) }));

describe('режим „Алгоритми“', () => {
  it('всяка функция от каталога се намира в истинския код', () => {
    const sources = { 'algorithm.js': algorithmSource, 'stats.js': statsSource, 'reminders.js': remindersSource };
    Object.values(ALGORITHMS).forEach(({ file, functions }) => {
      functions.forEach((name) => {
        const code = extractFunction(sources[file], name);
        expect(code.startsWith(`export function ${name}(`), name).toBe(true);
        expect(code.trimEnd().endsWith('}'), name).toBe(true);
      });
    });
    expect(extractFunction(algorithmSource, 'missing')).toBe('');
  });

  it('номерира алгоритмите в реда на каталога', () => {
    expect(algo('volume')).toContain('data-algo-label="1. Обем на тренировката"');
    expect(algo('muscleLoad')).toContain('data-algo-label="7. Баланс на мускулите"');
  });

  it('страницата „Алгоритми“ показва всички алгоритми номерирани, с формула и истинския код', async () => {
    document.body.innerHTML = '<main id="main"></main>';
    await renderAlgorithms({ isCurrent: () => true });
    const cards = [...document.querySelectorAll('.algo-card')];
    expect(cards).toHaveLength(Object.keys(ALGORITHMS).length);
    expect(cards.map((card) => card.querySelector('.algo-number').textContent)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(cards[4].querySelector('h2 .steady > span').textContent).toBe('Предложение за следващ път');
    expect(cards[4].querySelector('code').textContent).toContain('export function nextStep(');
    expect(cards[4].textContent).toContain('Къде се вижда:');
    expect(document.querySelector('[data-algo-toggle]').getAttribute('role')).toBe('switch');
  });

  it('бутонът включва ограждането, а натискане на оградено място показва описанието и кода', async () => {
    document.body.innerHTML = `
      <button data-algo-toggle aria-checked="false"></button>
      <main id="main"><a href="#/workouts" data-algo="volume" data-algo-label="Обем" data-algo-steps="Клек &lt;b&gt;: 5 × 10 × 40 kg = 2000 kg&#10;Общо: 2000 kg">1630 kg</a></main>`;
    initAlgorithms();
    allowAlgorithms(true);
    expect(document.documentElement.dataset.algorithms).toBe('off');

    const target = document.querySelector('[data-algo]');
    target.click();
    expect(document.querySelector('.algo-overlay')).toBeNull();
    await vi.waitFor(() => expect(window.location.hash).toBe('#/workouts'));
    window.location.hash = '#/start';
    await vi.waitFor(() => expect(window.location.hash).toBe('#/start'));

    document.querySelector('[data-algo-toggle]').click();
    expect(document.documentElement.dataset.algorithms).toBe('on');
    expect(document.querySelector('[data-algo-toggle]').getAttribute('aria-checked')).toBe('true');
    expect(target.getAttribute('tabindex')).toBe('0');

    target.click();
    await vi.waitFor(() => expect(document.querySelector('.algo-overlay')).not.toBeNull());
    const panel = document.querySelector('.algo-panel');
    expect(panel.querySelector('h2').textContent).toBe('1. Обем на тренировката');
    expect([...panel.querySelectorAll('.algo-own li')].map((item) => item.textContent)).toEqual(['Клек <b>: 5 × 10 × 40 kg = 2000 kg', 'Общо: 2000 kg']);
    expect(panel.querySelector('.algo-kicker').textContent).toBe('Алгоритъм 1 от 8');
    expect(panel.querySelector('code').textContent).toContain('export function setVolume(');
    expect(panel.querySelector('code').textContent).toContain('export function workoutVolume(');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(window.location.hash).toBe('#/start');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('.algo-overlay')).toBeNull();

    document.querySelector('[data-algo-toggle]').click();
    expect(document.documentElement.dataset.algorithms).toBe('off');
    expect(target.hasAttribute('tabindex')).toBe(false);
  });

  it('обикновен потребител не вижда страницата, а ограждането остава изключено', async () => {
    session.role = 'user';
    document.body.innerHTML = '<button data-algo-toggle aria-checked="false"></button><main id="main"></main>';
    await renderAlgorithms({ isCurrent: () => true });
    expect(document.querySelector('.algo-card')).toBeNull();
    expect(document.querySelector('#main').textContent).toContain('Този екран е само за администратори.');
    allowAlgorithms(false);
    document.querySelector('[data-algo-toggle]').click();
    expect(document.documentElement.dataset.algorithms).toBe('off');
    allowAlgorithms(true);
    expect(document.documentElement.dataset.algorithms).toBe('on');
    session.role = 'admin';
  });
});
