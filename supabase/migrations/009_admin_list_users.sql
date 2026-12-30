-- TRE English Academy — Admin-Only Registered Users Directory RPC
-- Non-destructive, idempotent, strictly protected by public.is_admin().
-- Students and anonymous callers receive a 403/exception; no user data leaks.

create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  display_name text,
  full_name text,
  username text,
  mobile_login text,
  levels text,
  daily_hours numeric,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden: administrator access required';
  end if;

  return query
  select
    u.id as user_id,
    u.email::text,
    coalesce(p.display_name, 'Student')::text,
    p.full_name::text,
    p.username::text,
    p.mobile_login::text,
    coalesce(p.levels, 'all')::text,
    coalesce(p.daily_hours, 8)::numeric,
    coalesce(r.role, 'student')::text,
    u.created_at,
    u.last_sign_in_at,
    p.updated_at
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  left join public.user_roles r on r.user_id = u.id
  order by u.created_at desc;
end;
$$;

revoke all on function public.admin_list_users() from public;
grant execute on function public.admin_list_users() to authenticated;
