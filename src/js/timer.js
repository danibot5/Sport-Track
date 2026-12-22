import { t } from './i18n.js';
import { showToast } from './ui.js';

const PRESETS = [60, 90, 120, 180];
let interval = null;
let lastRest = 90;
try {
  lastRest = Number(localStorage.getItem('sporttrack-rest')) || 90;
} catch {
  lastRest = 90;
}

export function startRest(box) {
  if (box) {
    start(box, lastRest);
  }
}

export function formatSeconds(total) {
  const seconds = Math.max(0, Math.round(total));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function beep() {
  try {
    const context = new AudioContext();
    const tone = context.createOscillator();
    tone.frequency.value = 880;
    tone.connect(context.destination);
    tone.start();
    tone.stop(context.currentTime + 0.25);
    tone.onended = () => context.close();
  } catch {
    return;
  }
}

function stop(box) {
  clearInterval(interval);
  interval = null;
  if (box) {
    box.querySelector('[data-rest-time]').textContent = '';
    box.querySelector('[data-rest-stop]').hidden = true;
  }
}

function start(box, seconds) {
  stop(box);
  const end = Date.now() + seconds * 1000;
  const output = box.querySelector('[data-rest-time]');
  box.querySelector('[data-rest-stop]').hidden = false;
  const tick = () => {
    if (!box.isConnected) {
      stop();
      return;
    }
    const left = (end - Date.now()) / 1000;
    if (left <= 0) {
      stop(box);
      beep();
      navigator.vibrate?.([200, 100, 200]);
      showToast(t('rest.done'), 'success');
      return;
    }
    output.textContent = formatSeconds(left);
  };
  tick();
  interval = setInterval(tick, 250);
}

export function restTimer() {
  return `
    <div class="rest-timer" data-rest-timer>
      <span class="rest-label">${t('rest.title')}</span>
      ${PRESETS.map((seconds) => `<button class="btn btn-ghost btn-small" type="button" data-rest="${seconds}">${formatSeconds(seconds)}</button>`).join('')}
      <output class="rest-time" data-rest-time aria-live="off"></output>
      <button class="btn btn-ghost btn-small" type="button" data-rest-stop hidden>${t('rest.stop')}</button>
    </div>`;
}

globalThis.document?.addEventListener('click', (event) => {
  const box = event.target.closest('[data-rest-timer]');
  if (!box) {
    return;
  }
  const preset = event.target.closest('[data-rest]');
  if (preset) {
    lastRest = Number(preset.dataset.rest);
    try {
      localStorage.setItem('sporttrack-rest', String(lastRest));
    } catch {
      lastRest = Number(preset.dataset.rest);
    }
    start(box, lastRest);
  } else if (event.target.closest('[data-rest-stop]')) {
    stop(box);
  }
});
