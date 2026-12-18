import { t } from './i18n.js';
import { icon } from './icons.js';

export function passwordField(id, name, attrs) {
  return `
    <div class="password-box">
      <input id="${id}" name="${name}" type="password" spellcheck="false" autocapitalize="none" ${attrs} required>
      <button class="password-eye" type="button" aria-controls="${id}" aria-label="${t('auth.showPassword')}">${icon('eye')}</button>
    </div>`;
}

function setVisible(button, visible) {
  const input = button.previousElementSibling;
  const { selectionStart, selectionEnd } = input;
  input.type = visible ? 'text' : 'password';
  if (document.activeElement === input) {
    input.setSelectionRange(selectionStart, selectionEnd);
  }
  button.classList.toggle('is-open', visible);
  button.setAttribute('aria-label', visible ? t('auth.hidePassword') : t('auth.showPassword'));
}

export function initPasswordFields(form) {
  const buttons = form.querySelectorAll('.password-eye');
  buttons.forEach((button) => {
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => setVisible(button, button.previousElementSibling.type === 'password'));
  });
  form.addEventListener('submit', () => buttons.forEach((button) => setVisible(button, false)));
}
