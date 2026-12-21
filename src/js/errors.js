import { t } from './i18n.js';

const AUTH_MESSAGES = [
  ['current password is wrong', 'err.wrongPassword'],
  ['should be different from the old password', 'err.samePassword'],
  ['invalid login credentials', 'err.credentials'],
  ['email not confirmed', 'err.notConfirmed'],
  ['user already registered', 'err.registered'],
  ['password should be at least', 'err.passwordShort'],
  ['unable to validate email', 'err.emailInvalid'],
  ['email address', 'err.emailRejected'],
  ['rate limit', 'err.rateLimit'],
  ['invalid api key', 'err.invalidKey'],
  ['no api key', 'err.noKey'],
  ['secret api key', 'err.secretKey'],
  ['requested path is invalid', 'err.badUrl'],
  ['invalid path', 'err.badUrl'],
  ['jwt expired', 'err.session'],
  ['dynamically imported module', 'err.outdated'],
  ['importing a module script', 'err.outdated'],
  ['failed to fetch', 'err.network'],
  ['load failed', 'err.network'],
  ['networkerror', 'err.network'],
  ['network', 'err.network']
];

const DB_MESSAGES = {
  '23505': 'err.duplicate',
  '23503': 'err.inUse',
  '23001': 'err.inUse',
  '23514': 'err.outOfRange',
  '23502': 'err.required',
  '42501': 'err.forbidden',
  'PGRST116': 'err.noRows',
  'PGRST301': 'err.session'
};

export function needsReload(error) {
  return /dynamically imported module|importing a module script/i.test(error?.message ?? '');
}

export function translateError(error) {
  if (!error) {
    return '';
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return t('err.offline');
  }
  if (error.code && DB_MESSAGES[error.code]) {
    return t(DB_MESSAGES[error.code]);
  }
  const text = String(error.message ?? error).toLowerCase();
  const match = AUTH_MESSAGES.find(([needle]) => text.includes(needle));
  if (match) {
    return t(match[1]);
  }
  if (error.status === 404) {
    return t('err.notFound');
  }
  if (error.status >= 500) {
    return t('err.server');
  }
  console.error('SportTrack: unknown error', error);
  return t('err.unexpected');
}
