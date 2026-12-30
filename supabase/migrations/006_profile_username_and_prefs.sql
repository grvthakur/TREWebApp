-- TRE English Academy — Non-Destructive Profile, Unique Username & Learning Preferences Migration
-- Preserves all existing auth UUIDs, user_roles, student progress, and guest records.

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists username text,
  add column if not exists mobile_login text,
  add column if not exists date_of_birth date,
  add column if not exists gender text,
  add column if not exists bio text,
  add column if not exists line_spacing text not null default 'normal',
  add column if not exists reading_width text not null default 'comfortable',
  add column if not exists reduced_motion boolean not null default false,
  add column if not exists notification_prefs jsonb not null default '{}'::jsonb,
  add column if not exists weekly_schedule jsonb not null default '{}'::jsonb;

-- Format check on username when provided (letters, numbers, underscore, period; 3-30 chars)
alter table public.profiles drop constraint if exists chk_profiles_username_format;
alter table public.profiles
  add constraint chk_profiles_username_format
  check (username is null or username ~ '^[a-zA-Z0-9_.]{3,30}$');

-- Reserved username protection
create or replace function public.enforce_profile_username_rules()
returns trigger
language plpgsql
as $$
declare
  v_lower text;
begin
  if new.username is not null then
    v_lower := lower(btrim(new.username));
    new.username := v_lower;
    if v_lower in ('admin', 'administrator', 'root', 'system', 'support', 'bpsc', 'tre', 'moderator', 'staff', 'official', 'security', 'help') then
      raise exception 'This username is reserved.';
    end if;
  end if;
  if new.mobile_login is not null then
    new.mobile_login := regexp_replace(btrim(new.mobile_login), '[^0-9+]', '', 'g');
    if new.mobile_login = '' then
      new.mobile_login := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_profile_username_rules on public.profiles;
create trigger trg_enforce_profile_username_rules
  before insert or update of username, mobile_login on public.profiles
  for each row execute function public.enforce_profile_username_rules();

-- Case-insensitive unique indexes (nullable so existing rows remain completely valid)
create unique index if not exists idx_profiles_username_lower_unique
  on public.profiles (lower(username))
  where username is not null;

create unique index if not exists idx_profiles_mobile_login_unique
  on public.profiles (mobile_login)
  where mobile_login is not null;

-- Prevent accidental deletion of the sole administrator account from user_roles
create or replace function public.protect_last_admin()
returns trigger
language plpgsql
as $$
declare
  v_admin_count int;
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    select count(*) into v_admin_count from public.user_roles where role = 'admin';
    if v_admin_count <= 1 then
      raise exception 'Cannot remove or demote the last authorized administrator.';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists trg_protect_last_admin on public.user_roles;
create trigger trg_protect_last_admin
  before update or delete on public.user_roles
  for each row execute function public.protect_last_admin();
