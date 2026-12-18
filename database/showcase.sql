do $$
declare
  showcase_email text := 'showcase@sporttrack.test';
  uid uuid;
  plan_a uuid;
  plan_b uuid;
  plan_c uuid;
  w uuid;
  monday date;
  ball uuid;
  squat uuid := (select id from public.exercises where user_id is null and name = 'Клек с щанга');
  bench uuid := (select id from public.exercises where user_id is null and name = 'Лежанка');
  row_ex uuid := (select id from public.exercises where user_id is null and name = 'Гребане с щанга');
  plank uuid := (select id from public.exercises where user_id is null and name = 'Планк');
  deadlift uuid := (select id from public.exercises where user_id is null and name = 'Мъртва тяга');
  press uuid := (select id from public.exercises where user_id is null and name = 'Раменна преса с дъмбели');
  lunges uuid := (select id from public.exercises where user_id is null and name = 'Напади');
  pullups uuid := (select id from public.exercises where user_id is null and name = 'Набирания');
  pushups uuid := (select id from public.exercises where user_id is null and name = 'Лицеви опори');
  running uuid := (select id from public.exercises where user_id is null and name = 'Бягане');
  rope uuid := (select id from public.exercises where user_id is null and name = 'Въже за скачане');
  stretch uuid := (select id from public.exercises where user_id is null and name = 'Разтягане на задно бедро');
  cycling uuid := (select id from public.exercises where user_id is null and name = 'Колоездене');
  squat_kg numeric[] := '{50,52.5,55,57.5,60,55,60,62.5,65,67.5,70,72.5}';
  bench_kg numeric[] := '{40,40,42.5,42.5,45,42.5,45,47.5,47.5,50,50,52.5}';
  row_kg numeric[] := '{35,35,37.5,40,40,37.5,40,42.5,42.5,45,45,47.5}';
  deadlift_kg numeric[] := '{60,65,70,70,75,70,75,80,80,85,90,90}';
  press_kg numeric[] := '{12,12,12,14,14,12,14,14,16,16,16,18}';
  lunges_kg numeric[] := '{12,14,14,16,16,14,16,18,18,20,20,22}';
  pullup_reps integer[] := '{4,5,5,6,6,5,7,7,8,8,9,10}';
  pushup_reps integer[] := '{10,11,12,13,14,12,15,16,17,18,19,20}';
  run_minutes integer[] := '{15,16,18,20,20,18,22,24,25,26,28,30}';
  ride_minutes integer[] := '{30,30,35,35,40,40,45,45,50,50,55,60}';
  body_kg numeric[] := '{76.8,76.5,76.3,75.9,75.8,75.9,75.4,75.1,74.8,74.6,74.2,73.9}';
  effort integer[] := '{6,6,7,7,8,5,7,7,8,8,8,9}';
begin
  select id into uid from auth.users where email = showcase_email;

  if uid is null then
    raise exception 'Няма потребител с имейл %. Създайте го от Authentication > Users и пуснете файла отново.', showcase_email;
  end if;

  if num_nulls(squat, bench, row_ex, plank, deadlift, press, lunges, pullups, pushups, running, rope, stretch, cycling) > 0 then
    raise exception 'Липсват общи упражнения. Първо пуснете seed.sql.';
  end if;

  delete from public.body_weights where user_id = uid;
  delete from public.goals where user_id = uid;
  delete from public.workouts where user_id = uid;
  delete from public.plans where user_id = uid;
  delete from public.exercises where user_id = uid;

  insert into public.exercises (user_id, name, category, uses_weight, muscles)
  values (uid, 'Хвърляне на медицинска топка', 'strength', true, '{abs,shoulders,chest}')
  returning id into ball;

  insert into public.plans (user_id, name, description)
  values (uid, 'Цяло тяло А', 'Основна силова тренировка за начинаещи, 3 пъти седмично.')
  returning id into plan_a;
  insert into public.plans (user_id, name, description)
  values (uid, 'Сила и техника', 'Мъртва тяга, рамене и упражнения със собствено тегло.')
  returning id into plan_b;
  insert into public.plans (user_id, name, description)
  values (uid, 'Кардио и издръжливост', 'Бягане, въже и разтягане в края на седмицата.')
  returning id into plan_c;

  insert into public.plan_items (plan_id, exercise_id, position, target_sets, target_reps, target_weight_kg, target_duration_minutes) values
    (plan_a, squat, 1, 3, 8, 72.5, null),
    (plan_a, bench, 2, 3, 8, 52.5, null),
    (plan_a, row_ex, 3, 3, 10, 47.5, null),
    (plan_a, plank, 4, 2, null, null, 2),
    (plan_b, deadlift, 1, 3, 6, 90, null),
    (plan_b, press, 2, 3, 10, 18, null),
    (plan_b, lunges, 3, 3, 10, 22, null),
    (plan_b, pullups, 4, 3, 10, null, null),
    (plan_b, pushups, 5, 2, 20, null, null),
    (plan_c, running, 1, 1, null, null, 30),
    (plan_c, rope, 2, 3, null, null, 3),
    (plan_c, stretch, 3, 2, null, null, 3);

  for i in 1..12 loop
    monday := date_trunc('week', current_date)::date - 7 * (12 - i);

    insert into public.workouts (user_id, plan_id, title, workout_date, rpe, notes)
    values (uid, plan_a, 'Цяло тяло А', monday, effort[i],
      case i when 1 then 'Първа тренировка по плана.' when 6 then 'По-лека седмица за възстановяване.' end)
    returning id into w;
    insert into public.workout_items (workout_id, exercise_id, set_number, repetitions, weight_kg)
    select w, squat, s, 8, squat_kg[i] from generate_series(1, 3) s
    union all select w, bench, s, case when s = 3 and i % 3 = 0 then 7 else 8 end, bench_kg[i] from generate_series(1, 3) s
    union all select w, row_ex, s, 10, row_kg[i] from generate_series(1, 3) s;
    insert into public.workout_items (workout_id, exercise_id, set_number, duration_minutes)
    select w, plank, s, case when i < 6 then 1 else 2 end from generate_series(1, 2) s;

    if monday + 2 <= current_date then
      insert into public.workouts (user_id, plan_id, title, workout_date, rpe)
      values (uid, plan_b, 'Сила и техника', monday + 2, least(effort[i] + 1, 10))
      returning id into w;
      insert into public.workout_items (workout_id, exercise_id, set_number, repetitions, weight_kg)
      select w, deadlift, s, 6, deadlift_kg[i] from generate_series(1, 3) s
      union all select w, press, s, case when s = 3 and i % 4 = 0 then 8 else 10 end, press_kg[i] from generate_series(1, 3) s
      union all select w, lunges, s, 10, lunges_kg[i] from generate_series(1, 3) s
      union all select w, pullups, s, pullup_reps[i] - (s - 1), null from generate_series(1, 3) s
      union all select w, pushups, s, pushup_reps[i], null from generate_series(1, 2) s;
      if i % 3 = 0 then
        insert into public.workout_items (workout_id, exercise_id, set_number, repetitions, weight_kg)
        select w, ball, s, 10, 4 from generate_series(1, 2) s;
      end if;
    end if;

    if monday + 4 <= current_date then
      insert into public.workouts (user_id, plan_id, title, workout_date, rpe)
      values (uid, plan_c, 'Кардио и издръжливост', monday + 4, effort[i])
      returning id into w;
      insert into public.workout_items (workout_id, exercise_id, set_number, duration_minutes)
      select w, running, 1, run_minutes[i]
      union all select w, rope, s, 3 from generate_series(1, 3) s
      union all select w, stretch, s, 3 from generate_series(1, 2) s;
    end if;

    if i % 2 = 0 and monday + 5 <= current_date then
      insert into public.workouts (user_id, title, workout_date, rpe)
      values (uid, 'Кардио', monday + 5, 5)
      returning id into w;
      insert into public.workout_items (workout_id, exercise_id, set_number, duration_minutes)
      values (w, cycling, 1, ride_minutes[i]);
    end if;

    insert into public.body_weights (user_id, measured_on, weight_kg) values (uid, monday, body_kg[i]);
  end loop;

  insert into public.goals (user_id, title, goal_type, exercise_id, target_value, unit, due_date, completed) values
    (uid, '3 тренировки седмично', 'workouts_per_week', null, 3, 'тренировки', current_date + 60, false),
    (uid, 'Седмичен обем 8000 kg', 'weekly_volume', null, 8000, 'kg', current_date + 30, false),
    (uid, 'Клек с 80 kg', 'exercise_weight', squat, 80, 'kg', current_date + 45, false),
    (uid, 'Лежанка с 60 kg', 'exercise_weight', bench, 60, 'kg', current_date + 75, false),
    (uid, 'Да избягам 10 km без спиране', 'custom', null, 10, 'km', current_date + 90, false),
    (uid, 'Да избягам 5 km без спиране', 'custom', null, 5, 'km', current_date - 20, true),
    (uid, 'Клек с 50 kg', 'exercise_weight', squat, 50, 'kg', current_date - 50, true),
    (uid, '10 набирания без прекъсване', 'custom', null, 10, 'повторения', current_date - 2, true);
end;
$$;
