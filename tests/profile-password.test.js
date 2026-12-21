// @vitest-environment jsdom
// Формата за смяна на паролата в „Профил“ (#93).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/js/api.js', () => ({
  fetchBodyWeights: vi.fn(async () => []),
  fetchExercises: vi.fn(async () => []),
  fetchWorkouts: vi.fn(async () => []),
  saveBodyWeight: vi.fn(),
  deleteBodyWeight: vi.fn(),
  updateProfile: vi.fn()
}));
vi.mock('../src/js/auth.js', () => ({
  changePassword: vi.fn(),
  getDisplayName: () => 'Ники',
  loadProfile: vi.fn()
}));
vi.mock('../src/js/charts.js', () => ({ drawChart: vi.fn() }));

const { changePassword } = await import('../src/js/auth.js');
const { renderProfile } = await import('../src/js/views/profile.js');

// Примерни стойности само за тестовете.
const OLD = 'staraParola1';
const NEW = 'novaParola2';

function fill(form, current, next, confirm) {
  form.elements.currentPassword.value = current;
  form.elements.newPassword.value = next;
  form.elements.confirmPassword.value = confirm;
  form.dispatchEvent(new Event('submit', { cancelable: true }));
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('смяна на паролата в профила', () => {
  let form;

  beforeEach(async () => {
    vi.clearAllMocks();
    document.body.innerHTML = '<main id="main"></main><div id="toast-region"></div><span id="nav-avatar"></span><span id="nav-user-name"></span>';
    await renderProfile({ isCurrent: () => true });
    form = document.querySelector('#password-form');
  });

  it('има три полета за парола с око и правилен autocomplete', () => {
    expect(form.querySelectorAll('input[type="password"]')).toHaveLength(3);
    expect(form.querySelectorAll('.password-eye')).toHaveLength(3);
    expect(form.elements.currentPassword.autocomplete).toBe('current-password');
    expect(form.elements.newPassword.autocomplete).toBe('new-password');
  });

  it('не праща заявка, ако повторението не съвпада', async () => {
    fill(form, OLD, NEW, 'drugaParola3');
    await flush();
    expect(changePassword).not.toHaveBeenCalled();
    expect(form.querySelector('[data-error-for="confirmPassword"]').textContent).toBe('Паролите не съвпадат.');
    expect(form.elements.confirmPassword.getAttribute('aria-invalid')).toBe('true');
  });

  it('сменя паролата, изчиства полетата и показва съобщение', async () => {
    changePassword.mockResolvedValue();
    fill(form, OLD, NEW, NEW);
    await flush();
    expect(changePassword).toHaveBeenCalledWith(OLD, NEW);
    expect(form.elements.newPassword.value).toBe('');
    expect(document.querySelector('.toast-success').textContent).toBe('Паролата е сменена. Следващия път влезте с новата.');
  });

  it('показва грешката при грешна сегашна парола', async () => {
    changePassword.mockRejectedValue(new Error('current password is wrong'));
    fill(form, 'greshna1', NEW, NEW);
    await flush();
    expect(form.querySelector('.alert').textContent).toBe('Сегашната парола е грешна.');
    expect(form.querySelector('button[type="submit"]').disabled).toBe(false);
  });
});
