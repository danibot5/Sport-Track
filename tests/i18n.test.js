import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fetchExercises, fetchPlans } from '../src/js/api.js';
import { getLang, localize, mentions, setLang, steady, t, tn, TRANSLATIONS, tx } from '../src/js/i18n.js';
import { muscleFigure, MUSCLES, musclesUsed } from '../src/js/muscles.js';

const rows = vi.hoisted(() => ({ current: [] }));

vi.mock('../src/js/supabaseClient.js', () => {
  const query = new Proxy({}, {
    get: (target, name) => (name === 'then' ? (resolve) => resolve({ data: rows.current, error: null }) : () => query)
  });
  return { supabase: { from: () => query }, isConfigured: true };
});

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : [path];
  });
}

function usedKeys() {
  const keys = new Set();
  sourceFiles('src').filter((file) => /\.(js|html)$/.test(file)).forEach((file) => {
    const text = readFileSync(file, 'utf8');
    for (const match of text.matchAll(/\bt\('([\w.]+)'/g)) keys.add(match[1]);
    for (const match of text.matchAll(/\btn\('([\w.]+)'/g)) {
      keys.add(`${match[1]}.one`);
      keys.add(`${match[1]}.many`);
    }
    for (const match of text.matchAll(/data-i18n(?:-label)?="([\w.]+)"/g)) keys.add(match[1]);
  });
  ['overview', 'exercises', 'categories', 'templates', 'users'].forEach((tab) => keys.add(`admin.tab.${tab}`));
  ['user', 'admin'].forEach((role) => keys.add(`role.${role}`));
  MUSCLES.forEach((muscle) => keys.add(`muscle.${muscle}`));
  ['workouts_per_week', 'weekly_volume', 'exercise_weight', 'custom'].forEach((type) => ['goalType', 'goals.kind', 'goals.example', 'goals.ask', 'goals.track'].forEach((group) => keys.add(`${group}.${type}`)));
  ['up', 'down', 'same', 'none'].forEach((trend) => keys.add(`load.${trend}`));
  ['all', 'active', 'completed'].forEach((filter) => keys.add(`goals.filter.${filter}`));
  ['up', 'down', 'same'].forEach((direction) => keys.add(`spark.${direction}`));
  ['volume', 'weeklyLoad', 'goalProgress', 'records', 'nextStep', 'streak', 'muscleLoad'].forEach((id) => ['title', 'text', 'formula', 'where'].forEach((part) => keys.add(`algo.${id}.${part}`)));
  ['login', 'register', 'dashboard', 'workouts', 'plans', 'exercises', 'goals', 'progress', 'profile', 'algorithms', 'admin'].forEach((route) => keys.add(`nav.${route}`));
  return [...keys];
}

describe('i18n', () => {
  it('двойният надпис показва текущия език и пази място за другия', () => {
    const html = steady('dash.streakNote', { n: 3 });
    expect(html.startsWith('<span class="steady"><span>' + t('dash.streakNote', { n: 3 }) + '</span>')).toBe(true);
    expect(html).toContain('<span class="steady-alt" aria-hidden="true">' + TRANSLATIONS.en['dash.streakNote'].replace('{n}', '3') + '</span>');
    expect(mentions('Седмичен обем 8000 kg', ['Weekly volume', 'седмичен обем'])).toBe(true);
  });

  it('has the same keys in Bulgarian and English', () => {
    expect(Object.keys(TRANSLATIONS.en).sort()).toEqual(Object.keys(TRANSLATIONS.bg).sort());
  });

  it('has a translation in both languages for every key used in the code', () => {
    const missing = usedKeys().filter((key) => !TRANSLATIONS.bg[key] || !TRANSLATIONS.en[key]);
    expect(missing).toEqual([]);
  });

  it('defaults to Bulgarian', () => {
    expect(getLang()).toBe('bg');
    expect(t('nav.dashboard')).toBe('Табло');
  });

  it('fills in values and picks singular or plural', () => {
    expect(t('dash.hello', { name: 'Ани' })).toBe('Здравей, Ани!');
    expect(tn('plural.sets', 1)).toBe('1 серия');
    expect(tn('plural.sets', 3)).toBe('3 серии');
  });

  it('switches to English and falls back to the key for unknown text', () => {
    globalThis.document = { documentElement: {} };
    setLang('en');
    expect(t('nav.dashboard')).toBe('Dashboard');
    expect(tn('plural.sets', 1)).toBe('1 set');
    expect(t('missing.key')).toBe('missing.key');
    setLang('xx');
    expect(getLang()).toBe('bg');
  });

  it('collects the muscles of all exercises once, in body order', () => {
    const items = [
      { exercise: { muscles: ['quads', 'glutes'] } },
      { exercise: { muscles: ['chest', 'quads'] } },
      { exercise: null }
    ];
    expect(musclesUsed(items)).toEqual(['chest', 'glutes', 'quads']);
    expect(musclesUsed([])).toEqual([]);
  });

  it('draws every muscle and uses only known muscles in seed.sql and schema.sql', () => {
    MUSCLES.forEach((muscle) => expect(muscleFigure([muscle]), muscle).toContain(`data-muscle="${muscle}" class="on"`));
    expect(muscleFigure()).not.toContain('class="on"');
    const seeded = [...readFileSync('database/seed.sql', 'utf8').matchAll(/'\{([\w,]+)\}'/g)].map((match) => match[1].split(','));
    expect(seeded).toHaveLength(14);
    expect(seeded.flat().filter((muscle) => !MUSCLES.includes(muscle))).toEqual([]);
    const allowed = readFileSync('database/schema.sql', 'utf8').match(/muscles <@ array\[([^\]]+)\]/)[1].replaceAll("'", '').split(', ');
    expect(allowed).toEqual(MUSCLES);
  });

  it('has an English text for every demo text in seed.sql', () => {
    const seed = readFileSync('database/seed.sql', 'utf8');
    const texts = [...seed.matchAll(/'([^']*[А-Яа-я][^']*)'/g)].map((match) => match[1]).filter((text) => !text.includes('%'));
    setLang('en');
    expect(texts.length).toBeGreaterThan(20);
    expect(texts.filter((text) => /[А-Яа-я]/.test(tx(text)))).toEqual([]);
  });

  it('translates stored texts in both directions and leaves the rest alone', () => {
    setLang('en');
    expect(tx('Лежанка')).toBe('Bench press');
    expect(tx('Моя тренировка')).toBe('Моя тренировка');
    expect(localize({ name: 'Кардио', unit: 'тренировки', plan_items: [{ exercise: { name: 'Планк' } }] }))
      .toEqual({ name: 'Cardio', unit: 'тренировки', plan_items: [{ exercise: { name: 'Plank' } }] });
    setLang('bg');
    expect(tx('Bench press')).toBe('Лежанка');
    expect(tx('Лежанка')).toBe('Лежанка');
  });

  it('returns database rows in the chosen language', async () => {
    setLang('en');
    rows.current = [{ id: 1, name: 'Цяло тяло А', description: 'Основна силова тренировка за начинаещи, 3 пъти седмично.', plan_items: [{ position: 1, exercise: { name: 'Клек с щанга' } }] }];
    expect(JSON.stringify(await fetchPlans())).not.toMatch(/[А-Яа-я]/);
    rows.current = [{ name: 'Клек с щанга' }, { name: 'Лежанка' }, { name: 'Бягане' }];
    expect((await fetchExercises()).map((exercise) => exercise.name)).toEqual(['Barbell squat', 'Bench press', 'Running']);
    setLang('bg');
  });
});
