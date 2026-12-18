// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { initPasswordFields, passwordField } from '../src/js/passwordField.js';

it('окото показва паролата, сменя надписа си и я скрива при изпращане', () => {
  document.body.innerHTML = `<form>${passwordField('p', 'password', 'autocomplete="current-password"')}</form>`;
  const form = document.querySelector('form');
  const input = form.elements.password;
  const eye = form.querySelector('.password-eye');
  initPasswordFields(form);
  input.value = 'primer123';
  eye.click();
  expect(input.type).toBe('text');
  expect(input.value).toBe('primer123');
  expect(eye.getAttribute('aria-label')).toBe('Скрий паролата');
  eye.click();
  expect(input.type).toBe('password');
  eye.click();
  form.dispatchEvent(new Event('submit', { cancelable: true }));
  expect(input.type).toBe('password');
  expect(eye.getAttribute('aria-label')).toBe('Покажи паролата');
});
