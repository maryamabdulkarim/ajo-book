-- Ajo Book: details for the new holder flows.
--  * members.joined_turn: people added partway through a round pay from this turn.
--  * groups.extra: holder-only details with no column of their own: people who left
--    partway (and their payments), who has stopped paying, money carried from the last round.
-- Run this before the app version that uses these details goes live: older
-- functions would drop them on the next sync.
-- Safe to run more than once.

alter table public.members add column if not exists joined_turn integer not null default 1;
do $$ begin
  alter table public.members add constraint members_joined_turn_check check (joined_turn >= 1);
exception when duplicate_object then null; end $$;

alter table public.groups add column if not exists extra jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------- sync (now with joined_turn and extra)
create or replace function public.sync_save_group(g jsonb) returns bigint
language plpgsql volatile security invoker set search_path = public as $$
declare
  gid uuid := (g->>'id')::uuid;
  last_change timestamptz;
  v bigint;
begin
  insert into public.groups (id, holder_id, name, amount, fee, frequency, start_date,
                             link_on, link_mode, link_code, completed_at, created_at, extra)
  values (gid, auth.uid(), g->>'name', (g->>'amount')::int, (g->>'fee')::int, g->>'frequency',
          (g->>'start_date')::date, (g->>'link_on')::boolean, g->>'link_mode', g->>'link_code',
          (g->>'completed_at')::timestamptz, coalesce((g->>'created_at')::timestamptz, now()),
          coalesce(g->'extra', '{}'::jsonb))
  on conflict (id) do update set
    name = excluded.name, amount = excluded.amount, fee = excluded.fee,
    frequency = excluded.frequency, start_date = excluded.start_date,
    link_on = excluded.link_on, link_mode = excluded.link_mode, link_code = excluded.link_code,
    completed_at = excluded.completed_at, extra = excluded.extra, version = public.groups.version + 1, updated_at = now();

  -- People: drop anyone no longer in the group (their payments go with them), then upsert the rest.
  delete from public.members m
   where m.group_id = gid
     and m.id not in (select (x->>'id')::uuid from jsonb_array_elements(g->'members') x);
  insert into public.members (id, group_id, position, name, phone, whatsapp, backup_name, backup_phone, joined_turn)
  select (x->>'id')::uuid, gid, (x->>'position')::int, x->>'name', nullif(x->>'phone', ''),
         coalesce((x->>'whatsapp')::boolean, true), nullif(x->>'backup_name', ''), nullif(x->>'backup_phone', ''),
         greatest(coalesce((x->>'joined_turn')::int, 1), 1)
    from jsonb_array_elements(g->'members') x
  on conflict (id) do update set
    position = excluded.position, name = excluded.name, phone = excluded.phone,
    whatsapp = excluded.whatsapp, backup_name = excluded.backup_name, backup_phone = excluded.backup_phone,
    joined_turn = excluded.joined_turn;

  delete from public.payments where group_id = gid;
  insert into public.payments (group_id, turn, member_id, amount, method, paid_at)
  select gid, (x->>'turn')::int, (x->>'member_id')::uuid, (x->>'amount')::int, x->>'method', (x->>'paid_at')::timestamptz
    from jsonb_array_elements(g->'payments') x;

  delete from public.payouts where group_id = gid;
  insert into public.payouts (group_id, turn, member_id, amount, fee, paid_at)
  select gid, (x->>'turn')::int, (x->>'member_id')::uuid, (x->>'amount')::int, coalesce((x->>'fee')::int, 0), (x->>'paid_at')::timestamptz
    from jsonb_array_elements(g->'payouts') x;

  -- History: add only entries newer than what the server already has.
  select max(at) into last_change from public.changes where group_id = gid;
  insert into public.changes (group_id, at, kind, text)
  select gid, (x->>'at')::timestamptz, x->>'kind', x->>'text'
    from jsonb_array_elements(g->'history') x
   where last_change is null or (x->>'at')::timestamptz > last_change;

  select version into v from public.groups where id = gid;
  return v;
end $$;

create or replace function public.sync_my_groups() returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'amount', g.amount, 'fee', g.fee, 'frequency', g.frequency,
    'start_date', g.start_date, 'link_on', g.link_on, 'link_mode', g.link_mode, 'link_code', g.link_code,
    'completed_at', g.completed_at, 'created_at', g.created_at, 'version', g.version, 'extra', g.extra,
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', m.id, 'position', m.position, 'name', m.name, 'phone', m.phone, 'whatsapp', m.whatsapp,
                  'backup_name', m.backup_name, 'backup_phone', m.backup_phone, 'joined_turn', m.joined_turn) order by m.position), '[]')
                from public.members m where m.group_id = g.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                  'turn', p.turn, 'member_id', p.member_id, 'amount', p.amount, 'method', p.method, 'paid_at', p.paid_at)), '[]')
                 from public.payments p where p.group_id = g.id),
    'payouts', (select coalesce(jsonb_agg(jsonb_build_object(
                  'turn', o.turn, 'member_id', o.member_id, 'amount', o.amount, 'fee', o.fee, 'paid_at', o.paid_at)), '[]')
                from public.payouts o where o.group_id = g.id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('at', c.at, 'kind', c.kind, 'text', c.text) order by c.at desc), '[]')
                from (select * from public.changes where group_id = g.id order by at desc limit 500) c)
  ) order by g.created_at desc), '[]')
  from public.groups g
  where g.holder_id = auth.uid()
$$;

-- ---------------------------------------------------------------- members' link (now says when each person joined,
-- and whether they have a phone to confirm with, never the number itself)
create or replace function public.link_group(code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when g.link_on then jsonb_build_object(
      'on', true,
      'group', g.name,
      'holder', h.name,
      'holder_phone', h.phone,
      'mode', g.link_mode,
      'amount', g.amount, 'fee', g.fee, 'frequency', g.frequency, 'start', g.start_date,
      'updated', g.updated_at,
      'people', (select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'turn', m.position, 'joined', m.joined_turn,
                                    'has_phone', m.phone is not null) order by m.position)
                 from public.members m where m.group_id = g.id),
      'payments', case when g.link_mode = 'whole' then
                    (select coalesce(jsonb_agg(jsonb_build_object('turn', p.turn, 'member', p.member_id, 'amount', p.amount)), '[]')
                     from public.payments p where p.group_id = g.id) end,
      'payouts', case when g.link_mode = 'whole' then
                   (select coalesce(jsonb_agg(jsonb_build_object('turn', o.turn, 'member', o.member_id)), '[]')
                    from public.payouts o where o.group_id = g.id) end)
    else jsonb_build_object('on', false, 'holder', h.name, 'holder_phone', h.phone) end
  from public.groups g join public.holders h on h.id = g.holder_id
  where g.link_code = code and h.disabled_at is null
$$;
