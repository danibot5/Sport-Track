import { openAlgorithm } from './algoInspector.js';
import { exerciseSessions, loadSummary } from './algorithm.js';
import { fetchExercises, fetchGoals, fetchWorkouts } from './api.js';
import { getUser } from './auth.js';
import { formatDate, formatNumber } from './format.js';
import { progressRing, sparkline, trendValues } from './graphics.js';
import { getLang, getLocale, t, tn } from './i18n.js';
import { icon } from './icons.js';
import { muscleFigure } from './muscles.js';
import { activityFeed, pickActivity } from './reminders.js';
import { recordValue } from './stats.js';
import { escapeHtml } from './ui.js';
import { filterByMuscle } from './views/exercises.js';
import { goalStatus } from './views/goals.js';

const FRESH_MS = 10000;
const NEVER = { key: '', at: -Infinity };

let data = null;
let feed = [];
let fresh = new Set();
let failed = false;
let loaded = NEVER;
let request = 0;

const panel = () => document.getElementById('activity-panel');
const bell = () => document.getElementById('activity-bell');
const isOpen = () => panel().matches(':popover-open');
const storageKey = () => `sporttrack-activity-${getUser().id}`;

function readMemory() {
  try {
    return { seen: [], hidden: [], ...JSON.parse(localStorage.getItem(storageKey())) };
  } catch (error) {
    console.warn('Activity', error);
    return { seen: [], hidden: [] };
  }
}

function remember(list, ids) {
  const known = (id) => feed.some((item) => item.id === id);
  const memory = readMemory();
  memory[list] = [...new Set([...memory[list], ...ids])];
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ seen: memory.seen.filter(known), hidden: memory.hidden.filter(known) }));
  } catch (error) {
    console.warn('Activity', error);
  }
}

function rhythm({ counts, weeks }, weekday) {
  const letter = new Intl.DateTimeFormat(getLocale(), { weekday: 'narrow' });
  return `<span class="rhythm" aria-hidden="true">${counts.map((count, day) => `
    <span${day === weekday ? ' class="is-today"' : ''} style="--share: ${(count / weeks).toFixed(2)}"><i></i>${letter.format(new Date(2024, 0, day + 1))}</span>`).join('')}</span>`;
}

const bigNumber = (value) => `<span class="activity-number" aria-hidden="true">${formatNumber(value)}</span>`;

function startAction(plan) {
  return plan
    ? { href: `#/workouts/new/${plan.plan_id}`, label: t('act.startPlan', { name: escapeHtml(plan.plan?.name ?? plan.title) }) }
    : { href: '#/workouts/new', label: t('wo.new') };
}

function status(goal) {
  return goalStatus(goal, loadSummary(data.workouts).current, data.workouts);
}

const DESCRIBE = {
  today: ({ habit, weekday, times, plan }) => ({
    visual: rhythm(habit, weekday),
    title: t('act.today', { day: t(`act.on.${weekday}`) }),
    text: t(times === habit.weeks ? 'act.todayAlways' : 'act.todayText', { n: times, weeks: habit.weeks }),
    action: startAction(plan)
  }),
  away: ({ days, date, plan }) => ({
    visual: bigNumber(days),
    title: t('act.away'),
    text: t('act.awayText', { n: days, date: formatDate(date) }),
    action: startAction(plan)
  }),
  streak: ({ streak, missing }) => ({
    visual: bigNumber(streak),
    title: t('act.streak', { n: streak }),
    text: t('act.streakText', { workouts: tn('plural.workouts', missing) }),
    action: startAction(null)
  }),
  muscle: ({ muscle, days, date }) => ({
    visual: muscleFigure([muscle]),
    title: t('act.muscle', { muscle: t(`muscle.${muscle}`) }),
    text: t('act.muscleText', { n: days, date: formatDate(date) }),
    action: { href: '#/exercises', label: t('act.seeExercises'), muscle }
  }),
  record: ({ exerciseId, key, value, previous }) => ({
    visual: sparkline(trendValues(exerciseSessions(data.workouts, exerciseId)), 72, 40),
    title: t('act.record', { name: escapeHtml(data.exercises.find((exercise) => exercise.id === exerciseId)?.name ?? t('wo.unknownExercise')) }),
    text: t('act.recordText', { record: t(`records.${key}`), value: recordValue(key, value), previous: recordValue(key, previous) }),
    action: { href: `#/exercises/${exerciseId}`, label: t('act.seeExercise') }
  }),
  due: ({ goal, days }) => ({ text: `${days < 2 ? t(`act.due.${days}`) : t('act.due', { n: days })} ${status(goal).text}` }),
  overdue: ({ goal }) => ({ text: t('act.overdue', { date: formatDate(goal.due_date) }) }),
  near: ({ goal }) => ({ text: status(goal).text }),
  done: ({ goal }) => ({ text: status(goal).text })
};

function describe(item) {
  if (!item.goal) {
    return DESCRIBE[item.kind](item);
  }
  const { progress } = status(item.goal);
  return {
    visual: progress === null ? `<span class="activity-flag">${icon('flag')}</span>` : progressRing(progress, t('dash.goalProgress'), 60),
    title: escapeHtml(item.goal.title),
    action: { href: '#/goals', label: t('dash.seeGoals') },
    ...DESCRIBE[item.kind](item)
  };
}

function renderItem(item) {
  const { visual, title, text, action } = describe(item);
  return `
    <li class="activity-item${fresh.has(item.id) ? ' is-new' : ''}" data-activity="${escapeHtml(item.id)}">
      <span class="activity-visual">${visual}</span>
      <div class="activity-body">
        <h3>${title}</h3>
        <p>${text}</p>
        <a class="btn btn-small" href="${action.href}"${action.muscle ? ` data-show-muscle="${action.muscle}"` : ''}>${action.label}</a>
      </div>
      <button class="activity-close" type="button" data-activity-hide aria-label="${t('act.hide', { title })}">${icon('close')}</button>
    </li>`;
}

function shownItems() {
  return data ? pickActivity(feed, readMemory().hidden) : { reminders: [], news: [] };
}

function reminderSteps() {
  const { reminders, news } = shownItems();
  const shown = [...reminders, ...news];
  const plain = document.createElement('span');
  const title = (item) => {
    plain.innerHTML = describe(item).title;
    return plain.textContent;
  };
  return shown.length === 0 ? [] : [
    ...shown.map((item) => t('algo.own.reminder', { title: title(item), n: item.score })),
    t('algo.own.reminderResult', { n: shown.length, total: feed.length })
  ];
}

function emptyState() {
  if (!data) {
    return failed
      ? `<div class="activity-empty"><p>${t('act.failed')}</p><button class="btn btn-ghost btn-small" type="button" data-activity-retry>${t('common.retry')}</button></div>`
      : `<p class="activity-empty" role="status">${t('common.loading')}</p>`;
  }
  return data.workouts.length === 0
    ? `<div class="activity-empty"><p>${t('act.first')}</p><a class="btn btn-small" href="#/workouts/new">${t('wo.new')}</a></div>`
    : `<p class="activity-empty">${t('act.clear')}</p>`;
}

function renderPanel() {
  const { reminders, news } = shownItems();
  panel().innerHTML = `
    <div class="activity-head">
      <h2 id="activity-title">${t('act.title')}</h2>
      <button class="activity-close" type="button" popovertarget="activity-panel" popovertargetaction="hide" aria-label="${t('common.close')}">${icon('close')}</button>
    </div>
    ${reminders.length ? `<ul class="activity-list activity-reminders">${reminders.map(renderItem).join('')}</ul>` : ''}
    ${news.length ? `<h3 class="activity-news">${t('act.news')}</h3><ul class="activity-list">${news.map(renderItem).join('')}</ul>` : ''}
    ${reminders.length || news.length ? '' : emptyState()}
    <button class="activity-how" type="button" data-activity-how>${t('act.how')}</button>`;
}

function unseen() {
  const { seen } = readMemory();
  const { reminders, news } = shownItems();
  return [...reminders, ...news].map((item) => item.id).filter((id) => !seen.includes(id));
}

function renderBell() {
  const count = unseen().length;
  bell().classList.toggle('has-new', count > 0);
  bell().setAttribute('aria-label', count > 0 ? t('act.bellNew', { n: count }) : t('act.bell'));
  bell().querySelector('.bell-count').textContent = count || '';
}

function showOpen() {
  const ids = unseen();
  ids.forEach((id) => fresh.add(id));
  renderPanel();
  if (ids.length > 0) {
    remember('seen', ids);
  }
  renderBell();
}

export async function refreshActivity(force = false) {
  const user = getUser();
  const key = user ? `${user.id}-${getLang()}` : '';
  if (loaded.key !== key) {
    data = null;
    feed = [];
    loaded = NEVER;
  }
  if (!user) {
    request += 1;
    panel().hidePopover?.();
    return;
  }
  if (!force && performance.now() - loaded.at < FRESH_MS) {
    return;
  }
  const token = ++request;
  try {
    const [workouts, goals, exercises] = await Promise.all([fetchWorkouts(), fetchGoals(), fetchExercises()]);
    if (token !== request) {
      return;
    }
    const next = activityFeed({ workouts, goals, exercises });
    const changed = !data || JSON.stringify(next) !== JSON.stringify(feed);
    data = { workouts, goals, exercises };
    feed = next;
    failed = false;
    loaded = { key, at: performance.now() };
    if (isOpen() && changed) {
      showOpen();
    }
    renderBell();
  } catch (error) {
    if (token !== request) {
      return;
    }
    console.warn('Activity', error);
    failed = true;
    if (isOpen() && !data) {
      renderPanel();
    }
  }
}

async function hide(row) {
  const nextId = (row.nextElementSibling ?? row.previousElementSibling)?.dataset.activity;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await row.animate([{ height: `${row.offsetHeight}px`, opacity: 1 }, { height: 0, paddingBlock: 0, opacity: 0 }], { duration: 240, easing: 'ease-in-out' }).finished;
  }
  remember('hidden', [row.dataset.activity]);
  renderPanel();
  renderBell();
  const next = [...panel().querySelectorAll('[data-activity]')].find((item) => item.dataset.activity === nextId);
  (next ?? panel()).querySelector('.activity-close').focus();
}

export function initActivity() {
  panel().addEventListener('toggle', (event) => {
    if (event.newState === 'open') {
      fresh = new Set();
      showOpen();
      refreshActivity(true);
    }
  });
  panel().addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (link) {
      if (link.dataset.showMuscle) {
        filterByMuscle(link.dataset.showMuscle);
      }
      panel().hidePopover();
      if (window.location.hash === link.getAttribute('href')) {
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    } else if (event.target.closest('[data-activity-hide]')) {
      hide(event.target.closest('[data-activity]'));
    } else if (event.target.closest('[data-activity-retry]')) {
      refreshActivity(true);
    } else if (event.target.closest('[data-activity-how]')) {
      const steps = reminderSteps().join('\n');
      panel().hidePopover();
      openAlgorithm('reminders', steps);
    }
  });
}
