-- ============================================================================
-- Habit Tracker — Production Supabase / PostgreSQL Schema
-- ============================================================================
-- Aligned with:
--   * architecture.md (Habit model, local YYYY-MM-DD dates, streaks, progress)
--   * pr.md           (MVP CRUD, validation, duplicate prevention, streaks)
--   * pages.md        (Dark mode settings, Stats view, JSON backup, reminders)
--
-- Design & Security Standards:
--   * PostgreSQL 15+ / Supabase compatible, idempotent DDL
--   * Auth-synced public.users + public.user_preferences via private triggers
--   * BIGINT GENERATED ALWAYS AS IDENTITY PKs for habits & habit_completions
--   * DATE (calendar day, timezone-free) for created_date & completed_date
--   * Composite FK (habit_id, user_id) -> habits(id, user_id) prevents IDOR
--   * Partial unique index enforces case-insensitive uniqueness per active user
--   * RLS enabled on every public table using cached (select auth.uid())
--   * Views use security_invoker = true; public RPCs use SECURITY INVOKER +
--     empty search_path to prevent privilege escalation
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Private Schema & Auth Sync Triggers
-- ----------------------------------------------------------------------------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, display_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create or replace function private.handle_auth_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users
  set
    email = new.email,
    display_name = case
      when coalesce(display_name, '') = '' then
        coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
      else display_name
    end,
    avatar_url = coalesce(avatar_url, new.raw_user_meta_data ->> 'avatar_url'),
    updated_at = now()
  where id = new.id;

  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated, service_role;
revoke execute on function private.handle_auth_user_updated() from public, anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Public Helper Trigger Functions
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.guard_user_immutable_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    new.id := old.id;
    new.email := old.email;
  end if;
  return new;
end;
$$;

create or replace function public.normalize_habit_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(coalesce(new.name, ''));
  return new;
end;
$$;

create or replace function public.guard_habit_user_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. Tables
-- ----------------------------------------------------------------------------

-- 3.1 Users: application profile synced from auth.users
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  display_name text not null default '',
  avatar_url text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_display_name_length_chk check (char_length(display_name) <= 100),
  constraint users_avatar_url_length_chk check (avatar_url is null or char_length(avatar_url) <= 2048)
);

comment on table public.users is 'Public user profile synced from auth.users.';

-- 3.2 User Preferences: dark mode, daily reminder schedule, and local timezone
create table if not exists public.user_preferences (
  user_id uuid primary key default auth.uid() references public.users(id) on delete cascade,
  theme text not null default 'light',
  reminder_enabled boolean not null default false,
  reminder_time time not null default '20:00:00',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_preferences_theme_chk check (theme in ('light', 'dark', 'system')),
  constraint user_preferences_timezone_chk check (char_length(btrim(timezone)) between 1 and 64)
);

comment on table public.user_preferences is 'Per-user UI theme, daily reminder preferences, and local timezone.';

-- 3.3 Habits: core daily habits owned by a user
create table if not exists public.habits (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  name text not null,
  created_date date not null default (now() at time zone 'utc')::date,
  sort_order integer not null default 0,
  archived_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint habits_name_length_chk check (char_length(btrim(name)) between 1 and 60),
  constraint habits_id_user_id_uniq unique (id, user_id)
);

comment on table public.habits is 'Daily habits owned by a user (max 60 chars, case-insensitive unique while active).';
comment on column public.habits.created_date is 'User local calendar date (YYYY-MM-DD) when the habit was created.';

-- 3.4 Habit Completions: normalized daily check-ins (replaces completedDates[])
create table if not exists public.habit_completions (
  id bigint generated always as identity primary key,
  habit_id bigint not null,
  user_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  completed_date date not null,
  completed_at timestamptz not null default now(),
  constraint habit_completions_habit_owner_fkey
    foreign key (habit_id, user_id)
    references public.habits(id, user_id)
    on delete cascade,
  constraint habit_completions_habit_date_uniq unique (habit_id, completed_date)
);

comment on table public.habit_completions is 'Atomic daily habit completion records keyed by (habit_id, completed_date).';
comment on column public.habit_completions.completed_date is 'Local calendar date (YYYY-MM-DD) to preserve streaks across timezones.';

-- ----------------------------------------------------------------------------
-- 4. Indexes
-- ----------------------------------------------------------------------------

-- Active habits per user ordered for dashboard display
create index if not exists habits_user_active_order_idx
  on public.habits (user_id, sort_order, id)
  where archived_at is null;

-- Case-insensitive duplicate prevention for active habits per user
create unique index if not exists habits_user_lower_name_active_uidx
  on public.habits (user_id, lower(name))
  where archived_at is null;

-- Fast lookup for today's progress, weekly/monthly stats, and RLS filtering
create index if not exists habit_completions_user_date_habit_idx
  on public.habit_completions (user_id, completed_date desc, habit_id);

-- Covering index for composite FK (habit_id, user_id) & backward streak scans
create index if not exists habit_completions_habit_user_date_idx
  on public.habit_completions (habit_id, user_id, completed_date desc);

-- ----------------------------------------------------------------------------
-- 5. Triggers
-- ----------------------------------------------------------------------------

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email, raw_user_meta_data on auth.users
  for each row
  execute function private.handle_auth_user_updated();

drop trigger if exists set_users_updated_at on public.users;
create trigger set_users_updated_at
  before update on public.users
  for each row
  execute function public.set_updated_at();

drop trigger if exists guard_users_before_update on public.users;
create trigger guard_users_before_update
  before update on public.users
  for each row
  execute function public.guard_user_immutable_fields();

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row
  execute function public.set_updated_at();

drop trigger if exists normalize_habits_before_write on public.habits;
create trigger normalize_habits_before_write
  before insert or update on public.habits
  for each row
  execute function public.normalize_habit_fields();

drop trigger if exists set_habits_updated_at on public.habits;
create trigger set_habits_updated_at
  before update on public.habits
  for each row
  execute function public.set_updated_at();

drop trigger if exists guard_habits_user_id on public.habits;
create trigger guard_habits_user_id
  before update on public.habits
  for each row
  execute function public.guard_habit_user_immutable();

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS) & Least-Privilege Grants
-- ----------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.user_preferences enable row level security;
alter table public.habits enable row level security;
alter table public.habit_completions enable row level security;

revoke all on table public.users from public, anon;
revoke all on table public.user_preferences from public, anon;
revoke all on table public.habits from public, anon;
revoke all on table public.habit_completions from public, anon;

grant select, insert, update on table public.users to authenticated;
grant select, insert, update, delete on table public.user_preferences to authenticated;
grant select, insert, update, delete on table public.habits to authenticated;
grant select, insert, update, delete on table public.habit_completions to authenticated;

-- Users policies
drop policy if exists users_select_own on public.users;
create policy users_select_own
  on public.users
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists users_insert_own on public.users;
create policy users_insert_own
  on public.users
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists users_update_own on public.users;
create policy users_update_own
  on public.users
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- User preferences policies
drop policy if exists user_preferences_select_own on public.user_preferences;
create policy user_preferences_select_own
  on public.user_preferences
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists user_preferences_insert_own on public.user_preferences;
create policy user_preferences_insert_own
  on public.user_preferences
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists user_preferences_update_own on public.user_preferences;
create policy user_preferences_update_own
  on public.user_preferences
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists user_preferences_delete_own on public.user_preferences;
create policy user_preferences_delete_own
  on public.user_preferences
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Habits policies
drop policy if exists habits_select_own on public.habits;
create policy habits_select_own
  on public.habits
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists habits_insert_own on public.habits;
create policy habits_insert_own
  on public.habits
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists habits_update_own on public.habits;
create policy habits_update_own
  on public.habits
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists habits_delete_own on public.habits;
create policy habits_delete_own
  on public.habits
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Habit completions policies
drop policy if exists habit_completions_select_own on public.habit_completions;
create policy habit_completions_select_own
  on public.habit_completions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists habit_completions_insert_own on public.habit_completions;
create policy habit_completions_insert_own
  on public.habit_completions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists habit_completions_update_own on public.habit_completions;
create policy habit_completions_update_own
  on public.habit_completions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists habit_completions_delete_own on public.habit_completions;
create policy habit_completions_delete_own
  on public.habit_completions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 7. Views (Security Invoker) & RPC Functions
-- ----------------------------------------------------------------------------

-- Daily summary view respecting caller RLS
create or replace view public.habit_daily_summary
with (security_invoker = true) as
select
  hc.user_id,
  hc.completed_date,
  count(*)::integer as completed_count
from public.habit_completions hc
join public.habits h
  on h.id = hc.habit_id
 and h.user_id = hc.user_id
where h.archived_at is null
group by hc.user_id, hc.completed_date;

revoke all on public.habit_daily_summary from public, anon;
grant select on public.habit_daily_summary to authenticated;

-- Resolve caller's effective local date
create or replace function public.get_user_local_date(p_date date default null)
returns date
language sql
stable
set search_path = ''
as $$
  select coalesce(
    p_date,
    (
      now() at time zone coalesce(
        (
          select up.timezone
          from public.user_preferences up
          where up.user_id = (select auth.uid())
        ),
        'UTC'
      )
    )::date
  );
$$;

-- Atomic toggle for today's (or specified local date's) habit completion
create or replace function public.toggle_habit_completion(
  p_habit_id bigint,
  p_date date default null
)
returns table (
  habit_id bigint,
  completed_date date,
  is_completed boolean
)
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_target_date date := public.get_user_local_date(p_date);
  v_deleted_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.habits h
    where h.id = p_habit_id
      and h.user_id = v_user_id
      and h.archived_at is null
  ) then
    raise exception 'Habit not found' using errcode = 'P0002';
  end if;

  delete from public.habit_completions hc
  where hc.habit_id = p_habit_id
    and hc.user_id = v_user_id
    and hc.completed_date = v_target_date;

  get diagnostics v_deleted_count = row_count;

  if v_deleted_count > 0 then
    return query select p_habit_id, v_target_date, false;
  else
    insert into public.habit_completions (habit_id, user_id, completed_date)
    values (p_habit_id, v_user_id, v_target_date)
    on conflict on constraint habit_completions_habit_date_uniq do nothing;

    return query select p_habit_id, v_target_date, true;
  end if;
end;
$$;

-- Exact streak algorithm from architecture.md §6.3:
-- Starts at today if completed today, otherwise yesterday, walking backwards until first gap.
create or replace function public.get_habit_streak(
  p_habit_id bigint,
  p_today date default null
)
returns integer
language sql
stable
set search_path = ''
as $$
  with ctx as (
    select
      (select auth.uid()) as uid,
      public.get_user_local_date(p_today) as today_date
  ),
  anchor as (
    select
      ctx.uid,
      case
        when exists (
          select 1
          from public.habit_completions hc
          where hc.habit_id = p_habit_id
            and hc.user_id = ctx.uid
            and hc.completed_date = ctx.today_date
        ) then ctx.today_date
        else ctx.today_date - 1
      end as start_date
    from ctx
  ),
  ordered as (
    select
      (a.start_date - hc.completed_date) as days_ago,
      row_number() over (order by hc.completed_date desc) - 1 as seq_idx
    from public.habit_completions hc
    cross join anchor a
    where hc.habit_id = p_habit_id
      and hc.user_id = a.uid
      and hc.completed_date <= a.start_date
  )
  select coalesce(count(*)::integer, 0)
  from ordered
  where days_ago = seq_idx;
$$;

-- Single-round-trip dashboard RPC (habits + done_today + current_streak + best_streak + dates)
create or replace function public.get_habits_dashboard(p_today date default null)
returns table (
  id bigint,
  name text,
  created_date date,
  sort_order integer,
  done_today boolean,
  current_streak integer,
  best_streak integer,
  total_completions integer,
  completed_dates date[]
)
language sql
stable
set search_path = ''
as $$
  with ctx as (
    select
      (select auth.uid()) as uid,
      public.get_user_local_date(p_today) as today_date
  ),
  user_habits as (
    select h.id, h.name, h.created_date, h.sort_order
    from public.habits h
    cross join ctx
    where h.user_id = ctx.uid
      and h.archived_at is null
  ),
  completion_islands as (
    select
      hc.habit_id,
      hc.completed_date,
      hc.completed_date - (row_number() over (
        partition by hc.habit_id
        order by hc.completed_date
      ))::integer as island_key
    from public.habit_completions hc
    join user_habits uh on uh.id = hc.habit_id
    cross join ctx
    where hc.user_id = ctx.uid
  ),
  island_lengths as (
    select
      habit_id,
      island_key,
      count(*)::integer as run_len
    from completion_islands
    group by habit_id, island_key
  ),
  habit_agg as (
    select
      uh.id,
      bool_or(hc.completed_date = ctx.today_date) as done_today,
      count(hc.id)::integer as total_completions,
      coalesce(
        array_agg(hc.completed_date order by hc.completed_date asc)
          filter (where hc.completed_date is not null),
        '{}'::date[]
      ) as completed_dates,
      coalesce((select max(il.run_len) from island_lengths il where il.habit_id = uh.id), 0) as best_streak
    from user_habits uh
    cross join ctx
    left join public.habit_completions hc
      on hc.habit_id = uh.id
     and hc.user_id = ctx.uid
    group by uh.id
  )
  select
    uh.id,
    uh.name,
    uh.created_date,
    uh.sort_order,
    coalesce(ha.done_today, false) as done_today,
    public.get_habit_streak(uh.id, (select today_date from ctx)) as current_streak,
    ha.best_streak,
    ha.total_completions,
    ha.completed_dates
  from user_habits uh
  join habit_agg ha on ha.id = uh.id
  order by uh.sort_order asc, uh.id asc;
$$;

-- Stats view RPC (powers weekly chart, KPIs, and monthly heatmap)
create or replace function public.get_habit_stats(
  p_today date default null,
  p_days integer default 30
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with ctx as (
    select
      (select auth.uid()) as uid,
      public.get_user_local_date(p_today) as today_date,
      greatest(1, least(coalesce(p_days, 30), 365)) as window_days
  ),
  active_habits as (
    select h.id, h.name, h.created_date
    from public.habits h
    cross join ctx
    where h.user_id = ctx.uid
      and h.archived_at is null
  ),
  date_series as (
    select gs::date as day_date
    from ctx,
    generate_series(ctx.today_date - (ctx.window_days - 1), ctx.today_date, interval '1 day') as gs
  ),
  daily_counts as (
    select
      ds.day_date,
      count(hc.id)::integer as done_count,
      (
        select count(*)::integer
        from active_habits ah
        where ah.created_date <= ds.day_date
      ) as active_count
    from date_series ds
    left join public.habit_completions hc
      on hc.user_id = (select uid from ctx)
     and hc.completed_date = ds.day_date
     and hc.habit_id in (select id from active_habits)
    group by ds.day_date
  ),
  dash as (
    select * from public.get_habits_dashboard((select today_date from ctx))
  )
  select jsonb_build_object(
    'today', (select today_date from ctx),
    'totalHabits', (select count(*)::integer from active_habits),
    'bestStreak', coalesce((select max(d.best_streak) from dash d), 0),
    'totalCompletions', coalesce((select sum(d.total_completions)::integer from dash d), 0),
    'weekCompletionRate', coalesce((
      select round(
        100.0 * sum(dc.done_count) / nullif(sum(dc.active_count), 0)
      )::integer
      from daily_counts dc
      cross join ctx
      where dc.day_date >= ctx.today_date - 6
    ), 0),
    'dailySeries', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', dc.day_date,
          'done', dc.done_count,
          'total', dc.active_count,
          'percent', case
            when dc.active_count = 0 then 0
            else round(100.0 * dc.done_count / dc.active_count)::integer
          end
        )
        order by dc.day_date asc
      )
      from daily_counts dc
    ), '[]'::jsonb)
  );
$$;

-- JSON Backup Export compatible with architecture.md v1 localStorage format
create or replace function public.export_habit_tracker_data()
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'version', 1,
    'exportedAt', now(),
    'settings', coalesce(
      (
        select jsonb_build_object(
          'theme', up.theme,
          'reminderEnabled', up.reminder_enabled,
          'reminderTime', to_char(up.reminder_time, 'HH24:MI'),
          'timezone', up.timezone
        )
        from public.user_preferences up
        where up.user_id = (select auth.uid())
      ),
      jsonb_build_object(
        'theme', 'light',
        'reminderEnabled', false,
        'reminderTime', '20:00',
        'timezone', 'UTC'
      )
    ),
    'habits', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', h.id,
            'name', h.name,
            'createdAt', h.created_date,
            'completedDates', coalesce(
              (
                select jsonb_agg(hc.completed_date order by hc.completed_date asc)
                from public.habit_completions hc
                where hc.habit_id = h.id
                  and hc.user_id = h.user_id
              ),
              '[]'::jsonb
            )
          )
          order by h.sort_order asc, h.id asc
        )
        from public.habits h
        where h.user_id = (select auth.uid())
          and h.archived_at is null
      ),
      '[]'::jsonb
    )
  );
$$;

-- JSON Backup Import (merges or replaces localStorage habits & optional settings)
create or replace function public.import_habit_tracker_data(
  p_payload jsonb,
  p_replace boolean default false
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_item jsonb;
  v_habit_id bigint;
  v_name text;
  v_created_date date;
  v_date_str text;
  v_imported_habits integer := 0;
  v_imported_completions integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Invalid backup payload' using errcode = '22023';
  end if;

  if coalesce(p_replace, false) then
    delete from public.habits where user_id = v_user_id;
  end if;

  if jsonb_typeof(p_payload -> 'settings') = 'object' then
    insert into public.user_preferences (
      user_id,
      theme,
      reminder_enabled,
      reminder_time,
      timezone
    )
    values (
      v_user_id,
      case
        when (p_payload -> 'settings' ->> 'theme') in ('light', 'dark', 'system')
          then p_payload -> 'settings' ->> 'theme'
        else 'light'
      end,
      coalesce((p_payload -> 'settings' ->> 'reminderEnabled')::boolean, false),
      coalesce((p_payload -> 'settings' ->> 'reminderTime')::time, time '20:00:00'),
      coalesce(nullif(btrim(p_payload -> 'settings' ->> 'timezone'), ''), 'UTC')
    )
    on conflict (user_id) do update
      set theme = excluded.theme,
          reminder_enabled = excluded.reminder_enabled,
          reminder_time = excluded.reminder_time,
          timezone = excluded.timezone,
          updated_at = now();
  end if;

  for v_item in
    select value
    from jsonb_array_elements(coalesce(p_payload -> 'habits', '[]'::jsonb))
  loop
    v_name := btrim(coalesce(v_item ->> 'name', ''));
    if char_length(v_name) = 0 or char_length(v_name) > 60 then
      continue;
    end if;

    v_created_date := coalesce(
      nullif(v_item ->> 'createdAt', '')::date,
      public.get_user_local_date(null)
    );

    select h.id into v_habit_id
    from public.habits h
    where h.user_id = v_user_id
      and h.archived_at is null
      and lower(h.name) = lower(v_name);

    if v_habit_id is null then
      insert into public.habits (user_id, name, created_date)
      values (v_user_id, v_name, v_created_date)
      returning id into v_habit_id;
      v_imported_habits := v_imported_habits + 1;
    end if;

    for v_date_str in
      select jsonb_array_elements_text(coalesce(v_item -> 'completedDates', '[]'::jsonb))
    loop
      if v_date_str ~ '^\d{4}-\d{2}-\d{2}$' then
        insert into public.habit_completions (habit_id, user_id, completed_date)
        values (v_habit_id, v_user_id, v_date_str::date)
        on conflict on constraint habit_completions_habit_date_uniq do nothing;
        if found then
          v_imported_completions := v_imported_completions + 1;
        end if;
      end if;
    end loop;
  end loop;

  return jsonb_build_object(
    'importedHabits', v_imported_habits,
    'importedCompletions', v_imported_completions
  );
end;
$$;

-- Restrict function execution to authenticated users only
revoke all on function public.set_updated_at() from public;
revoke all on function public.guard_user_immutable_fields() from public;
revoke all on function public.normalize_habit_fields() from public;
revoke all on function public.guard_habit_user_immutable() from public;
revoke all on function public.get_user_local_date(date) from public, anon;
revoke all on function public.toggle_habit_completion(bigint, date) from public, anon;
revoke all on function public.get_habit_streak(bigint, date) from public, anon;
revoke all on function public.get_habits_dashboard(date) from public, anon;
revoke all on function public.get_habit_stats(date, integer) from public, anon;
revoke all on function public.export_habit_tracker_data() from public, anon;
revoke all on function public.import_habit_tracker_data(jsonb, boolean) from public, anon;

grant execute on function public.get_user_local_date(date) to authenticated;
grant execute on function public.toggle_habit_completion(bigint, date) to authenticated;
grant execute on function public.get_habit_streak(bigint, date) to authenticated;
grant execute on function public.get_habits_dashboard(date) to authenticated;
grant execute on function public.get_habit_stats(date, integer) to authenticated;
grant execute on function public.export_habit_tracker_data() to authenticated;
grant execute on function public.import_habit_tracker_data(jsonb, boolean) to authenticated;

commit;
