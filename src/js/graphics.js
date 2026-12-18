import { icon } from './icons.js';
import { t } from './i18n.js';

let count = 0;

export function progressRing(percent, label, size = 64, attrs = '') {
  count += 1;
  const id = `ring-gradient-${count}`;
  const radius = 26;
  const length = 2 * Math.PI * radius;
  const value = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  const center = percent === null ? '—' : value === 100 ? icon('check') : `${value}%`;
  const role = percent === null
    ? 'aria-hidden="true"'
    : `role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}" aria-label="${label}"`;
  return `
    <span class="ring${value === 100 ? ' is-done' : ''}" ${role}${attrs} style="--ring-size: ${size}px; --ring-length: ${length.toFixed(2)}">
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ring-from)"/><stop offset="1" stop-color="var(--ring-to)"/></linearGradient></defs>
        <circle class="ring-track" cx="32" cy="32" r="${radius}"/>
        <circle class="ring-value" cx="32" cy="32" r="${radius}" stroke="url(#${id})" stroke-dasharray="${length.toFixed(2)}" stroke-dashoffset="${(length * (1 - value / 100)).toFixed(2)}"/>
      </svg>
      <span class="ring-label">${center}</span>
    </span>`;
}

export function trendValues(sessions, limit = 8) {
  const key = sessions.some((session) => session.bestOneRepMax > 0)
    ? 'bestOneRepMax'
    : sessions.some((session) => session.maxReps > 0) ? 'maxReps' : 'minutes';
  return sessions.slice(-limit).map((session) => session[key]);
}

export function sparkline(values, width = 88, height = 28) {
  if (values.length < 2) {
    return '';
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = (width - 6) / (values.length - 1);
  const points = values.map((value, index) => [3 + index * step, height - 3 - ((value - min) / span) * (height - 6)]);
  const [lastX, lastY] = points.at(-1);
  const direction = values.at(-1) > values[0] ? 'up' : values.at(-1) < values[0] ? 'down' : 'same';
  return `
    <svg class="sparkline" data-trend="${direction}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${t(`spark.${direction}`)}">
      <polyline points="${points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>
      <circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="2.5"/>
    </svg>`;
}

export function countUp(root, format) {
  const nodes = [...root.querySelectorAll('[data-count]')];
  if (!globalThis.requestAnimationFrame || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, (now - start) / 700);
    const eased = 1 - (1 - progress) ** 3;
    nodes.forEach((node) => {
      const target = Number(node.dataset.count);
      node.firstChild.textContent = `${format(progress === 1 ? target : Math.round(target * eased))}${node.childNodes.length > 1 ? ' ' : ''}`;
    });
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}
