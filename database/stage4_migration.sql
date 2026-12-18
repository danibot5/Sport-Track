begin;

create table if not exists public.categories (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,29}$'),
  name_bg text not null check (char_length(trim(name_bg)) between 2 and 30),
  name_en text not null check (char_length(trim(name_en)) between 2 and 30),
  created_at timestamptz not null default now()
);

create unique index if not exists categories_name_bg_unique on public.categories (lower(name_bg));
create unique index if not exists categories_name_en_unique on public.categories (lower(name_en));

insert into public.categories (id, name_bg, name_en) values
  ('strength', 'Сила', 'Strength'),
  ('cardio', 'Кардио', 'Cardio'),
  ('flexibility', 'Гъвкавост', 'Flexibility'),
  ('other', 'Друго', 'Other')
on conflict (id) do nothing;

alter table public.exercises drop constraint if exists exercises_category_check;
alter table public.exercises drop constraint if exists exercises_category_fkey;
alter table public.exercises add constraint exercises_category_fkey
  foreign key (category) references public.categories (id) on delete restrict;
create index if not exists exercises_category_idx on public.exercises (category);

alter table public.goals drop constraint if exists goals_exercise_id_fkey;
alter table public.goals add constraint goals_exercise_id_fkey
  foreign key (exercise_id) references public.exercises (id) on delete no action;

alter table public.plans alter column user_id drop not null;

create or replace function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'active_users', (select count(distinct user_id) from public.workouts where workout_date between current_date - 6 and current_date),
    'workouts', (select count(*) from public.workouts),
    'recent_workouts', (select count(*) from public.workouts where workout_date between current_date - 6 and current_date),
    'shared_exercises', (select count(*) from public.exercises where user_id is null),
    'templates', (select count(*) from public.plans where user_id is null),
    'top_exercises', (
      select coalesce(jsonb_agg(jsonb_build_object('name', top.name, 'sets', top.sets) order by top.sets desc, top.name), '[]'::jsonb)
      from (
        select e.name, count(*) as sets
        from public.workout_items wi
        join public.exercises e on e.id = wi.exercise_id
        where e.user_id is null
        group by e.id, e.name
        order by count(*) desc, e.name
        limit 5
      ) as top
    )
  );
end;
$$;

create or replace function public.set_user_role(target_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() or target_id = (select auth.uid()) then
    raise exception 'role change not allowed' using errcode = '42501';
  end if;
  update public.profiles set role = new_role where id = target_id;
end;
$$;

alter table public.categories enable row level security;

drop policy if exists "categories_select_all" on public.categories;
create policy "categories_select_all" on public.categories
  for select to authenticated
  using (true);

drop policy if exists "categories_admin" on public.categories;
create policy "categories_admin" on public.categories
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "plans_select_templates" on public.plans;
create policy "plans_select_templates" on public.plans
  for select to authenticated
  using (user_id is null);

drop policy if exists "plans_all_own" on public.plans;
create policy "plans_all_own" on public.plans
  for all to authenticated
  using (user_id = (select auth.uid()) or (user_id is null and (select public.is_admin())))
  with check (user_id = (select auth.uid()) or (user_id is null and (select public.is_admin())));

drop policy if exists "plan_items_select_templates" on public.plan_items;
create policy "plan_items_select_templates" on public.plan_items
  for select to authenticated
  using (
    exists (select 1 from public.plans p where p.id = plan_items.plan_id and p.user_id is null)
  );

drop policy if exists "plan_items_all_own" on public.plan_items;
create policy "plan_items_all_own" on public.plan_items
  for all to authenticated
  using (
    exists (
      select 1 from public.plans p
      where p.id = plan_items.plan_id
        and (p.user_id = (select auth.uid()) or (p.user_id is null and (select public.is_admin())))
    )
  )
  with check (
    exists (
      select 1 from public.plans p
      join public.exercises e on e.id = plan_items.exercise_id
      where p.id = plan_items.plan_id
        and (
          (p.user_id = (select auth.uid()) and (e.user_id is null or e.user_id = (select auth.uid())))
          or (p.user_id is null and e.user_id is null and (select public.is_admin()))
        )
    )
  );

grant select, insert, update, delete on public.categories to authenticated;
revoke all on all tables in schema public from anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin(), public.admin_stats(), public.set_user_role(uuid, text) from public, anon;
grant execute on function public.is_admin(), public.admin_stats(), public.set_user_role(uuid, text) to authenticated;

commit;
