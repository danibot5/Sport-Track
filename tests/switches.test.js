// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { setTheme } from '../src/js/theme.js';
import { showUserName, switches } from '../src/js/ui.js';

const pressed = () => [...document.querySelectorAll('[aria-pressed="true"]')].map((button) => button.dataset.themePick ?? button.dataset.langPick);

describe('превключватели и акаунт в менюто', () => {
  it('всички превключватели за режим показват избрания', () => {
    document.body.innerHTML = switches() + switches();
    setTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(pressed()).toEqual(['dark', 'bg', 'dark', 'bg']);
    setTheme('light');
    expect(pressed()).toEqual(['light', 'bg', 'light', 'bg']);
  });

  it('показва името и първата му буква, и когато няма име', () => {
    document.body.innerHTML = '<span id="nav-avatar"></span><span id="nav-user-name"></span>';
    const text = () => ['nav-avatar', 'nav-user-name'].map((id) => document.getElementById(id).textContent);
    showUserName('Алекс');
    expect(text()).toEqual(['А', 'Алекс']);
    showUserName('');
    expect(text()).toEqual(['', '']);
  });
});
