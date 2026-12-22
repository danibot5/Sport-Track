import { t } from './i18n.js';
import { categorySlug, getCategories } from './categories.js';
import { formatNumber, GOAL_TYPES, toIsoDate } from './format.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_DATE = '2000-01-01';

function result(errors) {
  return { valid: Object.keys(errors).length === 0, errors };
}

function textLength(value) {
  return String(value ?? '').trim().length;
}

function isBlank(value) {
  return value === null || value === undefined || String(value).trim() === '';
}

function checkNumber(value, { min, max, integer = false, decimals = null }) {
  const number = Number(value);
  if (isBlank(value) || !Number.isFinite(number)) {
    return t('val.number');
  }
  if (integer && !Number.isInteger(number)) {
    return t('val.integer');
  }
  if (decimals !== null && (String(value).trim().split('.')[1]?.length ?? 0) > decimals) {
    return t('val.decimals', { n: decimals });
  }
  if (number < min) {
    return t('val.min', { n: min });
  }
  if (number > max) {
    return t('val.max', { n: max });
  }
  return null;
}

export function validateEmail(email) {
  if (isBlank(email)) {
    return t('val.emailRequired');
  }
  if (!EMAIL_PATTERN.test(String(email).trim())) {
    return t('val.emailInvalid');
  }
  return null;
}

export function validatePassword(password) {
  const value = String(password ?? '');
  if (value.length === 0) {
    return t('val.passwordRequired');
  }
  if (value.length < 8) {
    return t('val.passwordShort');
  }
  if (!/[A-Za-zА-Яа-я]/.test(value) || !/\d/.test(value)) {
    return t('val.passwordWeak');
  }
  return null;
}

export function validateLogin({ email, password }) {
  const errors = {};
  const emailError = validateEmail(email);
  if (emailError) {
    errors.email = emailError;
  }
  if (isBlank(password)) {
    errors.password = t('val.passwordRequired');
  }
  return result(errors);
}

export function validateRegistration({ displayName, email, password, confirmPassword }) {
  const errors = {};
  const nameLength = textLength(displayName);
  if (nameLength < 2 || nameLength > 50) {
    errors.displayName = t('val.displayName');
  }
  const emailError = validateEmail(email);
  if (emailError) {
    errors.email = emailError;
  }
  const passwordError = validatePassword(password);
  if (passwordError) {
    errors.password = passwordError;
  }
  if (!passwordError && password !== confirmPassword) {
    errors.confirmPassword = t('val.passwordMismatch');
  }
  return result(errors);
}

// Същите правила за новата парола като при регистрация, плюс повторение и разлика от старата.
export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  const errors = {};
  if (isBlank(currentPassword)) {
    errors.currentPassword = t('val.passwordRequired');
  }
  const passwordError = validatePassword(newPassword);
  if (passwordError) {
    errors.newPassword = passwordError;
  } else if (newPassword === currentPassword) {
    errors.newPassword = t('val.passwordSame');
  }
  if (!passwordError && newPassword !== confirmPassword) {
    errors.confirmPassword = t('val.passwordMismatch');
  }
  return result(errors);
}

export function validateExercise({ name, category }, takenNames = []) {
  const errors = {};
  const nameLength = textLength(name);
  const sameName = (other) => other.trim().toLowerCase() === String(name ?? '').trim().toLowerCase();
  if (nameLength < 2 || nameLength > 60) {
    errors.name = t('val.exerciseName');
  } else if (takenNames.some(sameName)) {
    errors.name = t('err.duplicate');
  }
  if (!getCategories().some((item) => item.id === category)) {
    errors.category = t('val.category');
  }
  return result(errors);
}

export function validateCategory({ nameBg, nameEn }) {
  const errors = {};
  if (textLength(nameBg) < 2 || textLength(nameBg) > 30) {
    errors.nameBg = t('val.categoryName');
  }
  if (textLength(nameEn) < 2 || textLength(nameEn) > 30) {
    errors.nameEn = t('val.categoryName');
  } else if (categorySlug(nameEn).length < 2) {
    errors.nameEn = t('val.categoryLatin');
  }
  return result(errors);
}

export function validateWorkoutSet({ repetitions, weightKg, durationMinutes }) {
  const errors = {};
  const hasReps = !isBlank(repetitions);
  const hasDuration = !isBlank(durationMinutes);
  if (!hasReps && !hasDuration) {
    errors.repetitions = t('val.repsOrDuration');
  }
  if (hasReps) {
    const error = checkNumber(repetitions, { min: 1, max: 1000, integer: true });
    if (error) {
      errors.repetitions = error;
    }
  }
  if (!isBlank(weightKg)) {
    const error = checkNumber(weightKg, { min: 0, max: 1000, decimals: 2 });
    if (error) {
      errors.weightKg = error;
    }
  }
  if (hasDuration) {
    const error = checkNumber(durationMinutes, { min: 1, max: 600, integer: true });
    if (error) {
      errors.durationMinutes = error;
    }
  }
  return result(errors);
}

export function validateGoal({ title, goalType = 'custom', exerciseId, targetValue, unit, dueDate, record = 0, savedDue = '' }, today = new Date()) {
  const errors = {};
  if (!GOAL_TYPES.includes(goalType)) {
    errors.goalType = t('val.goalType');
  }
  if (goalType === 'exercise_weight' && isBlank(exerciseId)) {
    errors.exerciseId = t('val.goalExercise');
  }
  const titleLength = textLength(title);
  if (titleLength < 2 || titleLength > 80) {
    errors.title = t('val.goalTitle');
  }
  if (isBlank(targetValue)) {
    errors.targetValue = t('val.targetRequired');
  } else {
    const limits = { workouts_per_week: { min: 1, max: 14, integer: true }, exercise_weight: { min: 0.01, max: 1000, decimals: 2 } };
    const targetError = checkNumber(targetValue, limits[goalType] ?? { min: 0.01, max: 100000, decimals: 2 });
    if (targetError) {
      errors.targetValue = targetError;
    } else if (goalType === 'exercise_weight' && Number(targetValue) <= record) {
      errors.targetValue = t('val.goalBelowRecord', { n: formatNumber(record) });
    }
  }
  const unitLength = textLength(unit);
  if (unitLength < 1 || unitLength > 20) {
    errors.unit = t('val.unit');
  }
  if (!isBlank(dueDate)) {
    const due = new Date(`${dueDate}T23:59:59`);
    if (Number.isNaN(due.getTime())) {
      errors.dueDate = t('val.dateInvalid');
    } else if (due < today && dueDate !== savedDue) {
      errors.dueDate = t('val.datePast');
    }
  }
  return result(errors);
}

export const MAX_WORKOUT_SETS = 50;
export const MAX_PLAN_ITEMS = 30;

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function validateProfile({ displayName }) {
  const errors = {};
  const nameLength = textLength(displayName);
  if (nameLength < 2 || nameLength > 50) {
    errors.displayName = t('val.displayName');
  }
  return result(errors);
}

export function validateBodyWeight({ measuredOn, weightKg }, today = new Date()) {
  const errors = {};
  if (isBlank(weightKg)) {
    errors.weightKg = t('val.weightRequired');
  } else {
    const error = checkNumber(weightKg, { min: 20, max: 400, decimals: 2 });
    if (error) {
      errors.weightKg = error;
    }
  }
  const date = new Date(`${measuredOn}T00:00:00`);
  if (isBlank(measuredOn) || Number.isNaN(date.getTime())) {
    errors.measuredOn = t('val.dateInvalid');
  } else if (date > today) {
    errors.measuredOn = t('val.dateFuture');
  } else if (measuredOn < MIN_DATE) {
    errors.measuredOn = t('val.dateOld');
  }
  return result(errors);
}

export function validateWorkout({ title, workoutDate, notes, rpe, sets = [] }, today = new Date()) {
  const errors = {};
  const titleLength = textLength(title);
  if (titleLength < 2 || titleLength > 80) {
    errors.title = t('val.workoutTitle');
  }
  if (isBlank(workoutDate)) {
    errors.workoutDate = t('val.dateRequired');
  } else if (!isValidIsoDate(workoutDate)) {
    errors.workoutDate = t('val.dateInvalid');
  } else if (workoutDate > toIsoDate(today)) {
    errors.workoutDate = t('val.dateFuture');
  } else if (workoutDate < MIN_DATE) {
    errors.workoutDate = t('val.dateOld');
  }
  if (!isBlank(rpe) && checkNumber(rpe, { min: 1, max: 10, integer: true })) {
    errors.rpe = t('val.rpe');
  }
  if (String(notes ?? '').length > 1000) {
    errors.notes = t('val.notesLong');
  }
  if (sets.length === 0) {
    errors.sets = t('val.setsRequired');
  } else if (sets.length > MAX_WORKOUT_SETS) {
    errors.sets = t('val.setsTooMany', { n: MAX_WORKOUT_SETS });
  }
  const setErrors = sets.map((set) => {
    const { errors: rowErrors } = validateWorkoutSet(set);
    if (isBlank(set.exerciseId)) {
      rowErrors.exerciseId = t('val.exerciseRequired');
    }
    return rowErrors;
  });
  const valid = Object.keys(errors).length === 0 && setErrors.every((row) => Object.keys(row).length === 0);
  return { valid, errors, setErrors };
}

export function validatePlanItem({ exerciseId, targetSets, targetReps, targetWeightKg, targetDurationMinutes }) {
  const errors = {};
  if (isBlank(exerciseId)) {
    errors.exerciseId = t('val.exerciseRequired');
  }
  const setsError = checkNumber(targetSets, { min: 1, max: 20, integer: true });
  if (setsError) {
    errors.targetSets = setsError;
  }
  const hasReps = !isBlank(targetReps);
  const hasDuration = !isBlank(targetDurationMinutes);
  if (!hasReps && !hasDuration) {
    errors.targetReps = t('val.repsOrDuration');
  }
  if (hasReps) {
    const error = checkNumber(targetReps, { min: 1, max: 200, integer: true });
    if (error) {
      errors.targetReps = error;
    }
  }
  if (!isBlank(targetWeightKg)) {
    const error = checkNumber(targetWeightKg, { min: 0, max: 1000, decimals: 2 });
    if (error) {
      errors.targetWeightKg = error;
    }
  }
  if (hasDuration) {
    const error = checkNumber(targetDurationMinutes, { min: 1, max: 600, integer: true });
    if (error) {
      errors.targetDurationMinutes = error;
    }
  }
  return result(errors);
}

export function validatePlan({ name, description, items = [] }) {
  const errors = {};
  const nameLength = textLength(name);
  if (nameLength < 2 || nameLength > 60) {
    errors.name = t('val.planName');
  }
  if (String(description ?? '').length > 500) {
    errors.description = t('val.descriptionLong');
  }
  if (items.length === 0) {
    errors.items = t('val.itemsRequired');
  } else if (items.length > MAX_PLAN_ITEMS) {
    errors.items = t('val.itemsTooMany', { n: MAX_PLAN_ITEMS });
  }
  const itemErrors = items.map((item) => validatePlanItem(item).errors);
  const valid = Object.keys(errors).length === 0 && itemErrors.every((row) => Object.keys(row).length === 0);
  return { valid, errors, itemErrors };
}
