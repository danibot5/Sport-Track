import algorithmSource from './algorithm.js?raw';
import statsSource from './stats.js?raw';
import remindersSource from './reminders.js?raw';
import { t } from './i18n.js';
import { escapeHtml } from './ui.js';

const STORAGE_KEY = 'sporttrack-algorithms';
const SOURCES = { 'algorithm.js': algorithmSource, 'stats.js': statsSource, 'reminders.js': remindersSource };
export const DOC_URL = 'https://github.com/danibot5/Sport-Track/blob/main/docs/ALGORITHM.md';

export const ALGORITHMS = {
  volume: { file: 'algorithm.js', functions: ['setVolume', 'workoutVolume', 'workoutMinutes'] },
  weeklyLoad: { file: 'algorithm.js', functions: ['weeklyLoad', 'percentChange', 'trend', 'loadSummary'] },
  goalProgress: { file: 'stats.js', functions: ['goalCurrentValue', 'bestWeightFor', 'goalProgress', 'goalSuggestions'] },
  records: { file: 'algorithm.js', functions: ['estimatedOneRepMax', 'exerciseSessions', 'personalRecords', 'findNewRecords'] },
  nextStep: { file: 'algorithm.js', functions: ['nextStep'] },
  streak: { file: 'algorithm.js', functions: ['weekStreak', 'activityCalendar'] },
  muscleLoad: { file: 'algorithm.js', functions: ['muscleLoad', 'muscleLevel'] },
  reminders: { file: 'reminders.js', functions: ['trainingDays', 'muscleGaps', 'activityFeed', 'pickActivity'] }
};

export function algoNumber(id) {
  return Object.keys(ALGORITHMS).indexOf(id) + 1;
}

export function algoTitle(id) {
  return `${algoNumber(id)}. ${t(`algo.${id}.title`)}`;
}

export function algo(id, steps = []) {
  return ` data-algo="${id}" data-algo-label="${escapeHtml(algoTitle(id))}" data-algo-steps="${escapeHtml(steps.join('\n'))}"`;
}

export function extractFunction(source, name) {
  const text = source.replace(/\r\n/g, '\n');
  const start = text.search(new RegExp(`^export (?:async )?function ${name}\\(`, 'm'));
  if (start < 0) {
    return '';
  }
  const end = text.indexOf('\n}', start);
  return text.slice(start, end < 0 ? undefined : end + 2);
}

function isOn() {
  return document.documentElement.dataset.algorithms === 'on';
}

function markTargets() {
  document.querySelectorAll('#main [data-algo]').forEach((node) => {
    if (isOn()) {
      node.setAttribute('tabindex', '0');
      node.setAttribute('role', 'button');
    } else if (node.getAttribute('role') === 'button') {
      node.removeAttribute('tabindex');
      node.removeAttribute('role');
    }
  });
}

let wanted = false;
let allowed = false;

function apply() {
  const on = wanted && allowed;
  document.documentElement.dataset.algorithms = on ? 'on' : 'off';
  document.querySelectorAll('[data-algo-toggle]').forEach((button) => button.setAttribute('aria-checked', String(on)));
  markTargets();
}

export function allowAlgorithms(admin) {
  allowed = admin;
  apply();
}

function setOn(on) {
  wanted = on;
  apply();
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    return;
  }
}

export function algorithmCode(id) {
  const entry = ALGORITHMS[id];
  return entry.functions.map((name) => extractFunction(SOURCES[entry.file], name)).filter(Boolean).join('\n\n');
}

function ownNumbers(steps) {
  return `
    <section class="algo-own">
      <h3>${t('algo.own.heading')}</h3>
      ${steps
        ? `<ol>${steps.split('\n').map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>`
        : `<p class="stat-note">${t('algo.own.none')}</p>`}
    </section>`;
}

export async function openAlgorithm(id, steps = '') {
  const entry = ALGORITHMS[id];
  if (!entry) {
    return null;
  }
  document.querySelector('.algo-overlay')?.remove();
  const previousFocus = document.activeElement;
  const code = algorithmCode(id);
  const overlay = document.createElement('div');
  overlay.className = 'algo-overlay';
  overlay.innerHTML = `
    <aside class="algo-panel" role="dialog" aria-modal="true" aria-labelledby="algo-title">
      <div class="algo-head">
        <p class="algo-kicker">${t('algo.kicker', { n: algoNumber(id), total: Object.keys(ALGORITHMS).length })}</p>
        <button class="btn btn-ghost btn-small" type="button" data-algo-close>${t('common.close')}</button>
      </div>
      <h2 id="algo-title">${algoTitle(id)}</h2>
      <p>${t(`algo.${id}.text`)}</p>
      <p class="algo-formula">${t(`algo.${id}.formula`)}</p>
      ${ownNumbers(steps)}
      <p class="stat-note">${t('algo.where', { file: `src/js/${entry.file}`, functions: entry.functions.join(', ') })}</p>
      <pre class="algo-code" tabindex="0" aria-label="${t('algo.code')}"><code>${escapeHtml(code)}</code></pre>
      <p class="algo-links"><a href="#/algorithms/${id}" data-algo-close>${t('algo.allLink')}</a> · <a href="${DOC_URL}" target="_blank" rel="noopener">${t('algo.docs')}</a></p>
    </aside>`;

  function close() {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    previousFocus?.focus?.({ preventScroll: true });
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      close();
    }
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-algo-close]')) {
      close();
    }
  });
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  overlay.querySelector('[data-algo-close]').focus();
  return overlay;
}

export function initAlgorithms() {
  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  setOn(stored === 'on');

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-algo-toggle]')) {
      setOn(!isOn());
      return;
    }
    const target = isOn() && event.target.closest('#main [data-algo]');
    if (target) {
      event.preventDefault();
      event.stopPropagation();
      openAlgorithm(target.dataset.algo, target.dataset.algoSteps);
    }
  }, true);

  document.addEventListener('keydown', (event) => {
    const target = isOn() && (event.key === 'Enter' || event.key === ' ') && event.target.closest?.('#main [data-algo]');
    if (target) {
      event.preventDefault();
      openAlgorithm(target.dataset.algo, target.dataset.algoSteps);
    }
  });

  new MutationObserver(markTargets).observe(document.getElementById('main'), { childList: true, subtree: true });
}
