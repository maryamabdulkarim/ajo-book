-- Ajo Book: first schema.
-- Holders own their groups. Members never sign in: they read through the
-- members' link functions at the bottom, which return only what the holder allows.
-- Admins see counts and holder accounts, never payments, member names or phones.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- holders
create table public.holders (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  phone       text,
  language    text not null default 'English',
  reminders   boolean not null default true,
  disabled_at timestamptz,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);

-- A holder row appears when someone signs in for the first time.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.holders (id) values (new.id) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- groups
create table public.groups (
  id           uuid primary key default gen_random_uuid(),
  holder_id    uuid not null references public.holders (id) on delete cascade,
  name         text not null check (length(name) between 1 and 80),
  amount       integer not null check (amount > 0),
  fee          integer not null default 0 check (fee >= 0),
  frequency    text not null check (frequency in ('daily', 'weekly', 'monthly')),
  start_date   date not null,
  link_on      boolean not null default false,
  link_mode    text not null default 'own' check (link_mode in ('own', 'whole')),
  link_code    text not null unique default encode(gen_random_bytes(9), 'base64'),
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  -- bumped on every change so a phone can tell if its copy is behind
  version      bigint not null default 1,
  updated_at   timestamptz not null default now()
);
create index groups_holder_idx on public.groups (holder_id);

create table public.members (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups (id) on delete cascade,
  position     integer not null check (position >= 1),
  name         text not null check (length(name) between 1 and 80),
  phone        text,
  whatsapp     boolean not null default true,
  backup_name  text,
  backup_phone text
);
create index members_group_idx on public.members (group_id, position);

create table public.payments (
  group_id  uuid not null references public.groups (id) on delete cascade,
  turn      integer not null check (turn >= 1),
  member_id uuid not null references public.members (id) on delete cascade,
  amount    integer not null check (amount > 0),
  method    text not null check (method in ('Cash', 'Transfer')),
  paid_at   timestamptz not null,
  primary key (group_id, turn, member_id)
);

create table public.payouts (
  group_id  uuid not null references public.groups (id) on delete cascade,
  turn      integer not null check (turn >= 1),
  member_id uuid not null references public.members (id) on delete cascade,
  amount    integer not null check (amount >= 0),
  fee       integer not null default 0 check (fee >= 0),
  paid_at   timestamptz not null,
  primary key (group_id, turn)
);

-- Change history is append-only: no update or delete policy is granted.
create table public.changes (
  id       bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  at       timestamptz not null default now(),
  kind     text not null,
  text     text not null
);
create index changes_group_idx on public.changes (group_id, at desc);

-- Bump a group's version whenever anything in it changes.
create function public.touch_group() returns trigger
language plpgsql security definer set search_path = public as $$
declare gid uuid := coalesce(new.group_id, old.group_id);
begin
  update public.groups set version = version + 1, updated_at = now() where id = gid;
  return null;
end $$;

create trigger members_touch  after insert or update or delete on public.members  for each row execute function public.touch_group();
create trigger payments_touch after insert or update or delete on public.payments for each row execute function public.touch_group();
create trigger payouts_touch  after insert or update or delete on public.payouts  for each row execute function public.touch_group();

-- ---------------------------------------------------------------- holder privacy
alter table public.holders  enable row level security;
alter table public.groups   enable row level security;
alter table public.members  enable row level security;
alter table public.payments enable row level security;
alter table public.payouts  enable row level security;
alter table public.changes  enable row level security;

create function public.owns_group(gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.groups g join public.holders h on h.id = g.holder_id
    where g.id = gid and g.holder_id = auth.uid() and h.disabled_at is null
  )
$$;

create policy "holder reads self"    on public.holders for select using (id = auth.uid());
create policy "holder updates self"  on public.holders for update using (id = auth.uid() and disabled_at is null)
  with check (id = auth.uid() and disabled_at is null);
create policy "holder deletes self"  on public.holders for delete using (id = auth.uid());

create function public.holder_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.holders where id = auth.uid() and disabled_at is null)
$$;

create policy "own groups" on public.groups for all
  using (holder_id = auth.uid() and public.holder_active())
  with check (holder_id = auth.uid() and public.holder_active());

create policy "own members"  on public.members  for all using (public.owns_group(group_id)) with check (public.owns_group(group_id));
create policy "own payments" on public.payments for all using (public.owns_group(group_id)) with check (public.owns_group(group_id));
create policy "own payouts"  on public.payouts  for all using (public.owns_group(group_id)) with check (public.owns_group(group_id));
create policy "read own changes" on public.changes for select using (public.owns_group(group_id));
create policy "add own changes"  on public.changes for insert with check (public.owns_group(group_id));

-- ---------------------------------------------------------------- members' link
-- Members open #/g/<code>. They pick their name, then prove it with the last
-- 4 digits of their phone. Wrong guesses are counted and limited.
create table public.link_attempts (
  link_code text not null,
  member_id uuid not null,
  at        timestamptz not null default now()
);
create index link_attempts_idx on public.link_attempts (link_code, member_id, at);
alter table public.link_attempts enable row level security; -- no policies: functions only

-- Step 1: the group name, holder name, mode and the list of names to pick from.
create function public.link_group(code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when g.link_on then jsonb_build_object(
      'on', true,
      'group', g.name,
      'holder', h.name,
      'mode', g.link_mode,
      'people', (select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'turn', m.position) order by m.position)
                 from public.members m where m.group_id = g.id))
    else jsonb_build_object('on', false) end
  from public.groups g join public.holders h on h.id = g.holder_id
  where g.link_code = code and h.disabled_at is null
$$;

-- Step 2: check the 4 digits and return what the holder allows.
create function public.link_status(code text, member uuid, last4 text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  g public.groups;
  m public.members;
  recent int;
begin
  select * into g from public.groups where link_code = code and link_on;
  if not found then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  select * into m from public.members where id = member and group_id = g.id;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unknown'); end if;

  select count(*) into recent from public.link_attempts
    where link_code = code and link_attempts.member_id = member and at > now() - interval '15 minutes';
  if recent >= 5 then return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;

  if m.phone is null or right(regexp_replace(m.phone, '\D', '', 'g'), 4) <> last4 then
    insert into public.link_attempts (link_code, member_id) values (code, member);
    return jsonb_build_object('ok', false, 'reason', 'wrong');
  end if;

  return jsonb_build_object(
    'ok', true,
    'group', g.name, 'amount', g.amount, 'frequency', g.frequency, 'start', g.start_date,
    'mode', g.link_mode, 'me', m.id,
    'people', (select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'turn', x.position) order by x.position)
               from public.members x where x.group_id = g.id and (g.link_mode = 'whole' or x.id = m.id)),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('turn', p.turn, 'member', p.member_id, 'amount', p.amount)), '[]')
                 from public.payments p where p.group_id = g.id and (g.link_mode = 'whole' or p.member_id = m.id)),
    'payouts', (select coalesce(jsonb_agg(jsonb_build_object('turn', o.turn, 'member', o.member_id)), '[]')
                from public.payouts o where o.group_id = g.id));
end $$;

revoke all on function public.link_group(text) from public;
revoke all on function public.link_status(text, uuid, text) from public;
grant execute on function public.link_group(text) to anon, authenticated;
grant execute on function public.link_status(text, uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------- admin
create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null check (role in ('owner', 'support')),
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "admin reads self" on public.admins for select using (user_id = auth.uid());

create table public.admin_log (
  id      bigint generated always as identity primary key,
  admin   uuid not null references auth.users (id),
  action  text not null,
  target  uuid,
  at      timestamptz not null default now()
);
alter table public.admin_log enable row level security; -- written by functions only

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Counts only. No payments, member names or phone numbers leave this function.
create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  return jsonb_build_object(
    'holders', (select count(*) from public.holders),
    'holders_this_week', (select count(*) from public.holders where created_at > now() - interval '7 days'),
    'active_groups', (select count(*) from public.groups where completed_at is null),
    'completed_groups', (select count(*) from public.groups where completed_at is not null),
    'link_share', (select round(100.0 * count(*) filter (where link_on) / nullif(count(*), 0))
                   from public.groups where completed_at is null),
    'weeks', (select jsonb_agg(n order by w) from (
                select w, (select count(*) from public.holders
                           where created_at >= date_trunc('week', now()) - (w || ' weeks')::interval
                             and created_at <  date_trunc('week', now()) - ((w - 1) || ' weeks')::interval) n
                from generate_series(7, 0, -1) w) s));
end $$;

create function public.admin_holders(search text default '', joined_days int default 30, page int default 0)
returns table (id uuid, name text, email text, joined timestamptz, groups bigint, completed bigint, last_seen timestamptz, disabled boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  return query
    select h.id, h.name, u.email::text, h.created_at,
           (select count(*) from public.groups g where g.holder_id = h.id and g.completed_at is null),
           (select count(*) from public.groups g where g.holder_id = h.id and g.completed_at is not null),
           h.last_seen, h.disabled_at is not null
    from public.holders h join auth.users u on u.id = h.id
    where h.created_at > now() - make_interval(days => joined_days)
      and (search = '' or h.name ilike '%' || search || '%' or u.email ilike '%' || search || '%')
    order by h.created_at desc
    limit 25 offset page * 25;
end $$;

create function public.admin_set_disabled(holder uuid, disabled boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  update public.holders set disabled_at = case when disabled then now() else null end where id = holder;
  insert into public.admin_log (admin, action, target)
    values (auth.uid(), case when disabled then 'disable' else 'enable' end, holder);
end $$;

revoke all on function public.admin_overview() from public;
revoke all on function public.admin_holders(text, int, int) from public;
revoke all on function public.admin_set_disabled(uuid, boolean) from public;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_holders(text, int, int) to authenticated;
grant execute on function public.admin_set_disabled(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- delete everything
-- "Delete all" in Account: removes the sign-in and, by cascade, every group,
-- person, payment, pay out and change the holder made.
create function public.delete_my_account() returns void
language sql volatile security definer set search_path = public, auth as $$
  delete from auth.users where id = auth.uid()
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
