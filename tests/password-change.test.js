// @vitest-environment jsdom
// Смяна на паролата от профила (#93): проверка на полетата, функцията в auth.js и формата.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn()
}));

vi.mock('../src/js/supabaseClient.js', () => ({ supabase: { auth } }));

const { changePassword, getUser, setSessionUser, signOut } = await import('../src/js/auth.js');
const { translateError } = await import('../src/js/errors.js');
const { validatePasswordChange } = await import('../src/js/validation.js');

// Примерни стойности само за тестовете, не са истински пароли.
const OLD = 'staraParola1';
const NEW = 'novaParola2';

describe('validatePasswordChange', () => {
  it('приема попълнена сегашна парола и силна нова, повторена вярно', () => {
    expect(validatePasswordChange({ currentPassword: OLD, newPassword: NEW, confirmPassword: NEW })).toEqual({ valid: true, errors: {} });
  });

  it('иска сегашната парола', () => {
    const { errors } = validatePasswordChange({ currentPassword: '', newPassword: NEW, confirmPassword: NEW });
    expect(errors.currentPassword).toBe('Въведете парола.');
  });

  it('прилага същите правила като при регистрация', () => {
    expect(validatePasswordChange({ currentPassword: OLD, newPassword: 'kratka1', confirmPassword: 'kratka1' }).errors.newPassword)
      .toMatch(/8/);
    expect(validatePasswordChange({ currentPassword: OLD, newPassword: 'samobukvi', confirmPassword: 'samobukvi' }).errors.newPassword)
      .toBe('Паролата трябва да съдържа поне една буква и една цифра.');
  });

  it('не приема нова парола, същата като старата', () => {
    const { errors } = validatePasswordChange({ currentPassword: OLD, newPassword: OLD, confirmPassword: OLD });
    expect(errors.newPassword).toBe('Новата парола трябва да е различна от сегашната.');
  });

  it('иска повторението да съвпада', () => {
    const { errors } = validatePasswordChange({ currentPassword: OLD, newPassword: NEW, confirmPassword: 'drugaParola3' });
    expect(errors).toEqual({ confirmPassword: 'Паролите не съвпадат.' });
  });
});

describe('changePassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setSessionUser({ id: 'u1', email: 'niki@sporttrack.test' });
  });

  it('първо проверява старата парола и чак тогава я сменя', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    auth.updateUser.mockResolvedValue({ data: {}, error: null });
    await changePassword(OLD, NEW);
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'niki@sporttrack.test', password: OLD });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: NEW });
    expect(auth.signInWithPassword.mock.invocationCallOrder[0]).toBeLessThan(auth.updateUser.mock.invocationCallOrder[0]);
  });

  it('при грешна стара парола не сменя нищо и казва какво не е наред', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials', status: 400 } });
    const error = await changePassword('greshna1', NEW).catch((caught) => caught);
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(translateError(error)).toBe('Сегашната парола е грешна.');
  });

  it('предава грешката от Supabase, ако новата парола е като старата', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
    auth.updateUser.mockResolvedValue({ data: {}, error: { message: 'New password should be different from the old password.', status: 422 } });
    const error = await changePassword(OLD, NEW).catch((caught) => caught);
    expect(translateError(error)).toBe('Новата парола трябва да е различна от старата.');
  });

  it('без интернет показва съобщение за връзката', async () => {
    auth.signInWithPassword.mockRejectedValue(new TypeError('Failed to fetch'));
    const error = await changePassword(OLD, NEW).catch((caught) => caught);
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(translateError(error)).toMatch(/интернет/i);
    online.mockRestore();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});

describe('signOut', () => {
  it('излиза само от това устройство', async () => {
    auth.signOut.mockResolvedValue({ error: null });
    setSessionUser({ id: 'u1' });
    await signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(getUser()).toBeNull();
  });
});
