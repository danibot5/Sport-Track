import { t } from './i18n.js';
import { muscleFigure } from './muscles.js';
import { escapeHtml } from './ui.js';

export function celebrate(records) {
  if (records.length === 0) {
    return null;
  }
  document.querySelector('.celebrate')?.remove();
  const [first, ...rest] = records;
  const previousFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'celebrate';
  overlay.innerHTML = `
    <div class="celebrate-card" role="dialog" aria-modal="true" aria-labelledby="celebrate-title">
      <div class="celebrate-burst" aria-hidden="true">${Array.from({ length: 12 }, (_, index) => `<span style="--i: ${index}"></span>`).join('')}</div>
      ${muscleFigure(first.muscles ?? [])}
      <p class="celebrate-kicker" id="celebrate-title">${t('celebrate.title')}</p>
      <p class="celebrate-value">${escapeHtml(first.value)}</p>
      <p class="celebrate-name">${escapeHtml(first.name)}</p>
      ${first.previous ? `<p class="celebrate-previous">${t('celebrate.previous', { value: escapeHtml(first.previous) })}</p>` : ''}
      ${rest.length ? `<p class="celebrate-more">${t('celebrate.more', { list: rest.map((record) => `${escapeHtml(record.name)} – ${escapeHtml(record.value)}`).join(', ') })}</p>` : ''}
      <button class="btn" type="button" data-celebrate-close>${t('celebrate.close')}</button>
    </div>`;

  function close() {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    (previousFocus?.isConnected ? previousFocus : document.getElementById('main'))?.focus?.({ preventScroll: true });
  }

  function onKey(event) {
    if (event.key === 'Escape') {
      close();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      overlay.querySelector('[data-celebrate-close]').focus();
    }
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-celebrate-close]')) {
      close();
    }
  });
  document.addEventListener('keydown', onKey);
  document.body.append(overlay);
  overlay.querySelector('[data-celebrate-close]').focus();
  return overlay;
}
