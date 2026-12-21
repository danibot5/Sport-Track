import { handOff, skeleton } from './handoff.js';
import { getLang, t, txOther } from './i18n.js';
import { icon } from './icons.js';
import { logo } from './logo.js';
import { muscleFigure } from './muscles.js';
import { keepShape } from './shape.js';
import { themeSwitch } from './theme.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function steadyText(text, alt = txOther(text)) {
  return alt === text ? escapeHtml(text) : `<span class="steady"><span>${escapeHtml(text)}</span><span class="steady-alt" aria-hidden="true">${escapeHtml(alt)}</span></span>`;
}

export function setView(html) {
  const main = document.getElementById('main');
  const waiting = main.querySelector('.skeleton:not(.is-leaving)');
  if (waiting) {
    handOff(main, waiting, html);
  } else {
    main.innerHTML = html;
  }
  return main;
}

function langSwitch() {
  return `
    <div class="segmented" role="group" aria-label="${t('lang.label')}" data-i18n-label="lang.label">
      ${Object.entries({ bg: 'Български', en: 'English' }).map(([lang, name]) => `<button type="button" lang="${lang}" title="${name}" data-lang-pick="${lang}" aria-pressed="${lang === getLang()}">${lang.toUpperCase()}</button>`).join('')}
    </div>`;
}

export function switches() {
  return themeSwitch() + langSwitch();
}

export function authTools() {
  return `<div class="switches auth-tools">${switches()}</div>`;
}

export function showUserName(name) {
  document.getElementById('nav-user-name').textContent = name;
  document.getElementById('nav-avatar').textContent = [...name][0] ?? '';
}

export function authAside() {
  return `
    <div class="auth-aside" aria-hidden="true">
      <span class="brand">${logo()}<span>SportTrack</span></span>
      ${muscleFigure(['chest', 'shoulders', 'abs', 'back', 'glutes', 'quads'])}
      <p class="auth-tagline">${t('auth.tagline')}</p>
    </div>`;
}

export function showLoading(route) {
  const main = document.getElementById('main');
  keepShape(main);
  main.innerHTML = skeleton(route);
  window.scrollTo(0, 0);
}

export function showToast(message, type = 'info') {
  const region = document.getElementById('toast-region');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  region.append(toast);
  setTimeout(() => toast.remove(), 4000);
}

export function showFieldErrors(form, errors) {
  form.querySelectorAll('[data-error-for]').forEach((node) => {
    const field = node.dataset.errorFor;
    node.textContent = errors[field] ?? '';
    const input = form.elements[field];
    if (input) {
      input.setAttribute('aria-invalid', errors[field] ? 'true' : 'false');
    }
  });
  const firstInvalid = Object.keys(errors).map((name) => form.elements[name]).find(Boolean);
  if (firstInvalid) {
    firstInvalid.focus();
  }
}

export function setFormAlert(form, message, type = 'error') {
  const alert = form.querySelector('.alert');
  if (!alert) {
    return;
  }
  alert.className = `alert alert-${type}`;
  alert.textContent = message ?? '';
}

export function setBusy(button, busy, busyText = t('common.wait')) {
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label ?? button.textContent;
    button.disabled = false;
  }
}

let menus = 0;

export function moreMenu(items) {
  menus += 1;
  const id = `more-${menus}`;
  return `
    <button class="btn btn-ghost btn-small more-button" type="button" popovertarget="${id}" aria-label="${t('common.more')}" title="${t('common.more')}">${icon('more')}</button>
    <div class="more-menu" id="${id}" popover>${items.map(({ label, href, attrs = '', danger }) => href
      ? `<a class="more-item" href="${href}">${label}</a>`
      : `<button class="more-item${danger ? ' is-danger' : ''}" type="button" popovertarget="${id}" popovertargetaction="hide" ${attrs}>${label}</button>`).join('')}</div>`;
}

export function ask(message, action = 'common.delete') {
  const dialog = document.createElement('dialog');
  dialog.className = 'ask';
  dialog.innerHTML = `
    <form method="dialog">
      <p>${escapeHtml(message)}</p>
      <div class="form-actions">
        <button class="btn btn-ghost" value="" autofocus>${t('common.cancel')}</button>
        <button class="btn${action === 'common.delete' ? ' btn-danger-solid' : ''}" value="yes">${t(action)}</button>
      </div>
    </form>`;
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'yes');
      dialog.remove();
    }, { once: true });
  });
}

export function initMenus() {
  document.addEventListener('beforetoggle', (event) => {
    const menu = event.target;
    if (event.newState !== 'open' || !menu.classList?.contains('more-menu')) {
      return;
    }
    const box = document.querySelector(`[popovertarget="${menu.id}"]`).getBoundingClientRect();
    const up = box.bottom > window.innerHeight * 0.6;
    menu.style.right = `${Math.max(8, document.documentElement.clientWidth - box.right)}px`;
    menu.style.top = up ? 'auto' : `${box.bottom + 6}px`;
    menu.style.bottom = up ? `${window.innerHeight - box.top + 6}px` : 'auto';
  }, true);
  window.addEventListener('scroll', () => {
    document.querySelectorAll('.more-menu:popover-open').forEach((menu) => menu.hidePopover());
  }, { passive: true });
}

export function renderError(message) {
  return `<div class="alert alert-error" role="alert">${escapeHtml(message)}</div>`;
}

export function renderEmpty(message, actionHtml = '') {
  return `<div class="empty-state"><p class="empty">${escapeHtml(message)}</p>${actionHtml}</div>`;
}

export function renderErrorPage(message) {
  return `
    <section class="error-page">
      <div class="card">
        <h1>${t('err.pageTitle')}</h1>
        ${renderError(message)}
        <div class="form-actions">
          <button class="btn" type="button" data-retry>${t('common.retry')}</button>
          <a class="btn btn-ghost" href="#/dashboard">${t('nav.dashboard')}</a>
        </div>
      </div>
    </section>`;
}
