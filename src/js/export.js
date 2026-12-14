import { getLocale, t } from './i18n.js';

function cell(value) {
  const text = String(value ?? '');
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function number(value) {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  return new Intl.NumberFormat(getLocale(), { useGrouping: false, maximumFractionDigits: 2 }).format(Number(value));
}

export function workoutsCsv(workouts, exercises) {
  const names = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));
  const header = [t('wo.date'), t('wo.title'), t('wo.exercise'), t('wo.set'), t('wo.reps'), t('wo.weight'), t('wo.minutes'), t('wo.rpe')];
  const rows = [...workouts]
    .sort((a, b) => a.workout_date.localeCompare(b.workout_date))
    .flatMap((workout) => [...(workout.workout_items ?? [])]
      .sort((a, b) => (a.set_number ?? 0) - (b.set_number ?? 0))
      .map((item, index) => [
        workout.workout_date,
        workout.title,
        names.get(item.exercise_id) ?? '',
        item.set_number ?? index + 1,
        number(item.repetitions),
        number(item.weight_kg),
        number(item.duration_minutes),
        number(workout.rpe)
      ]));
  return `﻿${[header, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}`;
}

export function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
