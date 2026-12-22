import { describe, expect, it } from 'vitest';
import {
  validateEmail,
  validateExercise,
  validateBodyWeight,
  validateGoal,
  validateProfile,
  validateLogin,
  validatePlan,
  validatePlanItem,
  validatePassword,
  validateRegistration,
  validateWorkout,
  validateWorkoutSet
} from '../src/js/validation.js';

describe('validateEmail', () => {
  it('приема валиден имейл', () => {
    expect(validateEmail('ivan@example.com')).toBeNull();
  });

  it('отхвърля празен имейл', () => {
    expect(validateEmail('   ')).toBe('Въведете имейл.');
  });

  it('отхвърля имейл без домейн', () => {
    expect(validateEmail('ivan@')).not.toBeNull();
  });
});

describe('validatePassword', () => {
  it('изисква поне 8 символа', () => {
    expect(validatePassword('abc12')).toMatch('8 символа');
  });

  it('изисква буква и цифра', () => {
    expect(validatePassword('abcdefgh')).not.toBeNull();
    expect(validatePassword('12345678')).not.toBeNull();
  });

  it('приема парола с кирилица и цифра', () => {
    expect(validatePassword('трениров1')).toBeNull();
  });
});

describe('validateLogin', () => {
  it('връща грешки за празни полета', () => {
    const { valid, errors } = validateLogin({ email: '', password: '' });
    expect(valid).toBe(false);
    expect(Object.keys(errors)).toEqual(['email', 'password']);
  });
});

describe('validateRegistration', () => {
  const base = { displayName: 'Иван', email: 'ivan@example.com', password: 'sport2026', confirmPassword: 'sport2026' };

  it('приема коректни данни', () => {
    expect(validateRegistration(base).valid).toBe(true);
  });

  it('открива несъвпадащи пароли', () => {
    const { errors } = validateRegistration({ ...base, confirmPassword: 'sport2027' });
    expect(errors.confirmPassword).toBe('Паролите не съвпадат.');
  });

  it('отхвърля твърде кратко име', () => {
    const { errors } = validateRegistration({ ...base, displayName: ' И ' });
    expect(errors.displayName).toBeDefined();
  });
});

describe('validateExercise', () => {
  it('приема име и позната категория', () => {
    expect(validateExercise({ name: 'Клек', category: 'strength' }).valid).toBe(true);
  });

  it('отхвърля непозната категория', () => {
    expect(validateExercise({ name: 'Клек', category: 'magic' }).errors.category).toBeDefined();
  });

  it('отхвърля име над 60 символа', () => {
    expect(validateExercise({ name: 'а'.repeat(61), category: 'cardio' }).errors.name).toBeDefined();
  });

  it('rejects a name that is already taken, ignoring case and spaces', () => {
    const taken = ['Лежанка', 'Bench press'];
    expect(validateExercise({ name: ' лежанка ', category: 'strength' }, taken).errors.name).toBeDefined();
    expect(validateExercise({ name: 'BENCH PRESS', category: 'strength' }, taken).errors.name).toBeDefined();
    expect(validateExercise({ name: 'Лежанка с дъмбели', category: 'strength' }, taken).valid).toBe(true);
  });
});

describe('validateWorkoutSet', () => {
  it('изисква повторения или продължителност', () => {
    expect(validateWorkoutSet({}).errors.repetitions).toBeDefined();
  });

  it('приема серия само с продължителност', () => {
    expect(validateWorkoutSet({ durationMinutes: '20' }).valid).toBe(true);
  });

  it('отхвърля отрицателна тежест и дробни повторения', () => {
    const { errors } = validateWorkoutSet({ repetitions: '8.5', weightKg: '-5' });
    expect(errors.repetitions).toBe('Въведете цяло число.');
    expect(errors.weightKg).toMatch('поне 0');
  });
});

describe('validateGoal', () => {
  const today = new Date(2026, 10, 12);

  it('приема коректна цел', () => {
    expect(validateGoal({ title: '3 тренировки', targetValue: '3', unit: 'бр.', dueDate: '2026-12-01' }, today).valid).toBe(true);
  });

  it('отхвърля нулева целева стойност', () => {
    expect(validateGoal({ title: 'Цел', targetValue: '0', unit: 'kg' }, today).errors.targetValue).toBeDefined();
  });

  it('отхвърля срок в миналото', () => {
    expect(validateGoal({ title: 'Цел', targetValue: '5', unit: 'km', dueDate: '2026-11-01' }, today).errors.dueDate).toBeDefined();
  });

  it('приема срок днес', () => {
    expect(validateGoal({ title: 'Цел', targetValue: '5', unit: 'km', dueDate: '2026-11-12' }, today).valid).toBe(true);
  });
});

describe('validateWorkout', () => {
  const base = { title: 'Цяло тяло', workoutDate: '2026-11-12', notes: '', sets: [{ exerciseId: 'e1', repetitions: '8', weightKg: '40' }] };

  it('приема тренировка с една серия', () => {
    expect(validateWorkout(base).valid).toBe(true);
  });

  it('изисква поне една серия и валидна дата', () => {
    const { valid, errors } = validateWorkout({ ...base, workoutDate: '2026-02-30', sets: [] });
    expect(valid).toBe(false);
    expect(errors.sets).toBe('Добавете поне една серия.');
    expect(errors.workoutDate).toBe('Невалидна дата.');
  });

  it('показва грешките за всяка серия поотделно', () => {
    const { valid, setErrors } = validateWorkout({ ...base, sets: [base.sets[0], { exerciseId: '', repetitions: '' }] });
    expect(valid).toBe(false);
    expect(setErrors[0]).toEqual({});
    expect(Object.keys(setErrors[1]).sort()).toEqual(['exerciseId', 'repetitions']);
  });

  it('отхвърля повече от 50 серии', () => {
    expect(validateWorkout({ ...base, sets: Array(51).fill(base.sets[0]) }).errors.sets).toMatch('50');
  });
});

describe('validatePlan', () => {
  it('иска поне едно упражнение', () => {
    const { valid, errors } = validatePlan({ name: 'Крака', description: '', items: [] });
    expect(valid).toBe(false);
    expect(errors.items).toBeDefined();
  });

  it('проверява името и целевите серии', () => {
    const { valid, errors, itemErrors } = validatePlan({ name: 'К', items: [{ exerciseId: 'e1', targetSets: '0', targetReps: '8' }] });
    expect(valid).toBe(false);
    expect(errors.name).toBeDefined();
    expect(itemErrors[0].targetSets).toMatch('поне 1');
  });

  it('изисква повторения или минути за упражнение в план', () => {
    expect(validatePlanItem({ exerciseId: 'e1', targetSets: '3' }).errors.targetReps).toBe('Въведете повторения или продължителност.');
    expect(validatePlanItem({ exerciseId: 'e1', targetSets: '1', targetDurationMinutes: '20' }).valid).toBe(true);
  });
});

describe('нови проверки', () => {
  const today = new Date(2026, 11, 14);

  it('изисква упражнение за цел „Тежест на упражнение“', () => {
    const goal = { title: 'Клек 100 kg', goalType: 'exercise_weight', targetValue: '100', unit: 'kg' };
    expect(validateGoal(goal, today).errors.exerciseId).toBeDefined();
    expect(validateGoal({ ...goal, exerciseId: 'squat' }, today).valid).toBe(true);
    expect(validateGoal({ ...goal, exerciseId: 'squat', record: 100 }, today).errors.targetValue).toBeDefined();
    expect(validateGoal({ title: 'Редовно', goalType: 'workouts_per_week', targetValue: '2.5', unit: 'тренировки' }, today).errors.targetValue).toBeDefined();
  });

  it('проверява телесното тегло и датата му', () => {
    expect(validateBodyWeight({ measuredOn: '2026-12-14', weightKg: '72.5' }, today).valid).toBe(true);
    expect(validateBodyWeight({ measuredOn: '2026-12-14', weightKg: '' }, today).errors.weightKg).toBeDefined();
    expect(validateBodyWeight({ measuredOn: '2026-12-14', weightKg: '5' }, today).errors.weightKg).toBeDefined();
    expect(validateBodyWeight({ measuredOn: '2026-12-20', weightKg: '72' }, today).errors.measuredOn).toBeDefined();
  });

  it('проверява името в профила', () => {
    expect(validateProfile({ displayName: 'Дани' }).valid).toBe(true);
    expect(validateProfile({ displayName: ' a ' }).errors.displayName).toBeDefined();
  });
});

describe('по-строга валидация (Етап 5)', () => {
  const set = { exerciseId: 'e1', repetitions: '8', weightKg: '60' };
  const workout = (extra) => ({ title: 'Крака', workoutDate: '2026-12-20', notes: '', rpe: '', sets: [set], ...extra });
  const today = new Date(2026, 11, 23);

  it('серия с 0 повторения или 0 минути не е серия', () => {
    expect(validateWorkoutSet({ repetitions: '0' }).valid).toBe(false);
    expect(validateWorkoutSet({ durationMinutes: '0' }).valid).toBe(false);
    expect(validateWorkoutSet({ repetitions: '1' }).valid).toBe(true);
  });

  it('тежестта е с най-много 2 знака след запетаята', () => {
    expect(validateWorkoutSet({ repetitions: '5', weightKg: '72.555' }).errors.weightKg).toBeDefined();
    expect(validateWorkoutSet({ repetitions: '5', weightKg: '72.25' }).valid).toBe(true);
  });

  it('тренировката не е в бъдещето, не е преди 2000 г. и усилието е 1–10', () => {
    expect(validateWorkout(workout(), today).valid).toBe(true);
    expect(validateWorkout(workout({ workoutDate: '2026-12-24' }), today).errors.workoutDate).toBeDefined();
    expect(validateWorkout(workout({ workoutDate: '0202-12-20' }), today).errors.workoutDate).toBeDefined();
    expect(validateWorkout(workout({ rpe: '11' }), today).errors.rpe).toBeDefined();
  });

  it('целта за тежест е до 1000 kg, а старият срок не пречи на редакцията', () => {
    const goal = { title: 'Клек', goalType: 'exercise_weight', exerciseId: 'e1', targetValue: '1500', unit: 'kg' };
    expect(validateGoal(goal, today).errors.targetValue).toBeDefined();
    const late = { ...goal, targetValue: '100', dueDate: '2026-12-01' };
    expect(validateGoal(late, today).errors.dueDate).toBeDefined();
    expect(validateGoal({ ...late, savedDue: '2026-12-01' }, today).valid).toBe(true);
  });
});
