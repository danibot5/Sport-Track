import { supabase } from './supabaseClient.js';
import { getUser } from './auth.js';
import { categorySlug, setCategories } from './categories.js';
import { canonical, getLocale, localize } from './i18n.js';

function unwrap({ data, error }) {
  if (error) {
    throw error;
  }
  return localize(data);
}

function byPosition(a, b) {
  return a.position - b.position;
}

function bySetNumber(a, b) {
  return a.set_number - b.set_number;
}

function emptyToNull(value) {
  return value === '' || value === undefined || value === null ? null : Number(value);
}

function textOrNull(value) {
  const text = String(value ?? '').trim();
  return text === '' ? null : text;
}

export async function fetchExercises() {
  const exercises = unwrap(
    await supabase
      .from('exercises')
      .select('id, user_id, name, category, uses_weight, muscles, created_at')
      .order('name')
  );
  return exercises.sort((a, b) => a.name.localeCompare(b.name, getLocale()));
}

export async function createExercise({ name, category, usesWeight, muscles = [] }, userId = getUser().id) {
  return unwrap(
    await supabase
      .from('exercises')
      .insert({ user_id: userId, name: canonical(name.trim()), category, uses_weight: usesWeight, muscles })
      .select()
      .single()
  );
}

export async function updateExercise(id, { name, category, usesWeight, muscles = [] }) {
  return unwrap(
    await supabase
      .from('exercises')
      .update({ name: canonical(name.trim()), category, uses_weight: usesWeight, muscles })
      .eq('id', id)
      .select()
      .single()
  );
}

export async function deleteExercise(id) {
  return unwrap(await supabase.from('exercises').delete().eq('id', id));
}

export async function fetchWorkouts() {
  return unwrap(
    await supabase
      .from('workouts')
      .select('id, plan_id, title, workout_date, notes, rpe, plan:plans(name), workout_items(exercise_id, set_number, repetitions, weight_kg, duration_minutes)')
      .order('workout_date', { ascending: false })
      .order('created_at', { ascending: false })
  );
}

export async function fetchWorkout(id) {
  const workout = unwrap(
    await supabase
      .from('workouts')
      .select(
        'id, plan_id, title, workout_date, notes, rpe, plan:plans(name), workout_items(id, set_number, repetitions, weight_kg, duration_minutes, exercise:exercises(id, name, uses_weight, muscles))'
      )
      .eq('id', id)
      .maybeSingle()
  );
  if (workout) {
    workout.workout_items.sort(bySetNumber);
  }
  return workout;
}

function workoutRow({ title, workoutDate, notes, planId, rpe }) {
  return {
    title: title.trim(),
    workout_date: workoutDate,
    notes: textOrNull(notes),
    plan_id: planId || null,
    rpe: emptyToNull(rpe)
  };
}

function workoutItemRows(workoutId, sets) {
  return sets.map((set, index) => ({
    workout_id: workoutId,
    exercise_id: set.exerciseId,
    set_number: index + 1,
    repetitions: emptyToNull(set.repetitions),
    weight_kg: emptyToNull(set.weightKg),
    duration_minutes: emptyToNull(set.durationMinutes)
  }));
}

export async function createWorkout(workout) {
  const created = unwrap(
    await supabase
      .from('workouts')
      .insert({ ...workoutRow(workout), user_id: getUser().id })
      .select('id')
      .single()
  );
  try {
    unwrap(await supabase.from('workout_items').insert(workoutItemRows(created.id, workout.sets)));
  } catch (error) {
    await supabase.from('workouts').delete().eq('id', created.id);
    throw error;
  }
  return created;
}

// Новите серии се добавят преди старите да се изтрият, за да не се загубят при грешка по средата.
export async function updateWorkout(id, workout, oldItemIds = []) {
  unwrap(await supabase.from('workouts').update(workoutRow(workout)).eq('id', id));
  unwrap(await supabase.from('workout_items').insert(workoutItemRows(id, workout.sets)));
  if (oldItemIds.length > 0) {
    unwrap(await supabase.from('workout_items').delete().in('id', oldItemIds));
  }
  return { id };
}

export async function deleteWorkout(id) {
  return unwrap(await supabase.from('workouts').delete().eq('id', id));
}

function selectPlans() {
  return supabase
    .from('plans')
    .select(
      'id, name, description, created_at, plan_items(id, position, target_sets, target_reps, target_weight_kg, target_duration_minutes, exercise:exercises(id, name, uses_weight, muscles))'
    )
    .order('created_at');
}

function sortPlanItems(plans) {
  plans.forEach((plan) => plan.plan_items.sort(byPosition));
  return plans;
}

export async function fetchPlans() {
  return sortPlanItems(unwrap(await selectPlans().not('user_id', 'is', null)));
}

export async function fetchTemplates() {
  return sortPlanItems(unwrap(await selectPlans().is('user_id', null)));
}

export async function fetchPlan(id) {
  const plan = unwrap(
    await supabase
      .from('plans')
      .select(
        'id, name, description, plan_items(id, position, target_sets, target_reps, target_weight_kg, target_duration_minutes, exercise:exercises(id, name, uses_weight, muscles))'
      )
      .eq('id', id)
      .maybeSingle()
  );
  if (plan) {
    plan.plan_items.sort(byPosition);
  }
  return plan;
}

function planItemRows(planId, items) {
  return items.map((item, index) => ({
    plan_id: planId,
    exercise_id: item.exerciseId,
    position: index + 1,
    target_sets: Number(item.targetSets),
    target_reps: emptyToNull(item.targetReps),
    target_weight_kg: emptyToNull(item.targetWeightKg),
    target_duration_minutes: emptyToNull(item.targetDurationMinutes)
  }));
}

export async function createPlan({ name, description, items }, userId = getUser().id) {
  const created = unwrap(
    await supabase
      .from('plans')
      .insert({ user_id: userId, name: canonical(name.trim()), description: canonical(textOrNull(description)) })
      .select('id')
      .single()
  );
  if (items.length > 0) {
    try {
      unwrap(await supabase.from('plan_items').insert(planItemRows(created.id, items)));
    } catch (error) {
      await supabase.from('plans').delete().eq('id', created.id);
      throw error;
    }
  }
  return created;
}

export async function updatePlan(id, { name, description, items }, oldItemIds = []) {
  unwrap(await supabase.from('plans').update({ name: canonical(name.trim()), description: canonical(textOrNull(description)) }).eq('id', id));
  if (items.length > 0) {
    unwrap(await supabase.from('plan_items').insert(planItemRows(id, items)));
  }
  if (oldItemIds.length > 0) {
    unwrap(await supabase.from('plan_items').delete().in('id', oldItemIds));
  }
  return { id };
}

export async function deletePlan(id) {
  return unwrap(await supabase.from('plans').delete().eq('id', id));
}

export async function fetchGoals() {
  return unwrap(
    await supabase
      .from('goals')
      .select('id, title, goal_type, exercise_id, target_value, unit, due_date, completed, created_at')
      .order('completed')
      .order('due_date', { ascending: true, nullsFirst: false })
  );
}

function goalRow({ title, goalType, exerciseId, targetValue, unit, dueDate }) {
  return {
    title: title.trim(),
    goal_type: goalType,
    exercise_id: goalType === 'exercise_weight' ? exerciseId : null,
    target_value: Number(targetValue),
    unit: unit.trim(),
    due_date: textOrNull(dueDate)
  };
}

export async function createGoal(goal) {
  return unwrap(await supabase.from('goals').insert({ user_id: getUser().id, ...goalRow(goal) }).select().single());
}

export async function updateGoal(id, goal) {
  return unwrap(await supabase.from('goals').update(goalRow(goal)).eq('id', id).select().single());
}

export async function setGoalCompleted(id, completed) {
  return unwrap(await supabase.from('goals').update({ completed }).eq('id', id).select().single());
}

export async function deleteGoal(id) {
  return unwrap(await supabase.from('goals').delete().eq('id', id));
}

export async function fetchBodyWeights() {
  return unwrap(await supabase.from('body_weights').select('id, measured_on, weight_kg').order('measured_on'));
}

export async function saveBodyWeight({ measuredOn, weightKg }) {
  return unwrap(
    await supabase
      .from('body_weights')
      .upsert({ user_id: getUser().id, measured_on: measuredOn, weight_kg: Number(weightKg) }, { onConflict: 'user_id,measured_on' })
      .select()
      .single()
  );
}

export async function deleteBodyWeight(id) {
  return unwrap(await supabase.from('body_weights').delete().eq('id', id));
}

export async function updateProfile(displayName) {
  return unwrap(
    await supabase
      .from('profiles')
      .update({ display_name: displayName.trim() })
      .eq('id', getUser().id)
      .select('id, display_name, role')
      .single()
  );
}

export async function fetchCategories() {
  const categories = unwrap(await supabase.from('categories').select('id, name_bg, name_en').order('created_at').order('name_bg'));
  setCategories(categories);
  return categories;
}

export async function createCategory({ nameBg, nameEn }) {
  return unwrap(
    await supabase.from('categories').insert({ id: categorySlug(nameEn), name_bg: nameBg.trim(), name_en: nameEn.trim() }).select('id').single()
  );
}

export async function updateCategory(id, { nameBg, nameEn }) {
  return unwrap(
    await supabase.from('categories').update({ name_bg: nameBg.trim(), name_en: nameEn.trim() }).eq('id', id).select('id').single()
  );
}

export async function deleteCategory(id) {
  return unwrap(await supabase.from('categories').delete().eq('id', id));
}

export async function fetchAdminStats() {
  return unwrap(await supabase.rpc('admin_stats'));
}

export async function fetchProfiles() {
  return unwrap(await supabase.from('profiles').select('id, display_name, role, created_at').order('display_name'));
}

export async function setUserRole(id, role) {
  return unwrap(await supabase.rpc('set_user_role', { target_id: id, new_role: role }));
}
