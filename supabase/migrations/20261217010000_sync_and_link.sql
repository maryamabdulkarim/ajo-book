-- Ajo Book: sync functions for the app, and a members' link that carries
-- everything the member screens need.
-- Safe to run more than once.

-- ---------------------------------------------------------------- sync
-- The app sends one whole group at a time. The newest save wins for the group's
-- settings, people, payments and pay outs. Change history is only ever added to.
-- Runs as the signed-in holder, so the privacy rules on every table still apply.
create or replace function public.sync_save_group(g jsonb) returns bigint
language plpgsql volatile security invoker set search_path = public as $$
declare
  gid uuid := (g->>'id')::uuid;
  last_change timestamptz;
  v bigint;
begin
  insert into public.groups (id, holder_id, name, amount, fee, frequency, start_date,
                             link_on, link_mode, link_code, completed_at, created_at)
  values (gid, auth.uid(), g->>'name', (g->>'amount')::int, (g->>'fee')::int, g->>'frequency',
          (g->>'start_date')::date, (g->>'link_on')::boolean, g->>'link_mode', g->>'link_code',
          (g->>'completed_at')::timestamptz, coalesce((g->>'created_at')::timestamptz, now()))
  on conflict (id) do update set
    name = excluded.name, amount = excluded.amount, fee = excluded.fee,
    frequency = excluded.frequency, start_date = excluded.start_date,
    link_on = excluded.link_on, link_mode = excluded.link_mode, link_code = excluded.link_code,
    completed_at = excluded.completed_at, version = public.groups.version + 1, updated_at = now();

  -- People: drop anyone no longer in the group (their payments go with them), then upsert the rest.
  delete from public.members m
   where m.group_id = gid
     and m.id not in (select (x->>'id')::uuid from jsonb_array_elements(g->'members') x);
  insert into public.members (id, group_id, position, name, phone, whatsapp, backup_name, backup_phone)
  select (x->>'id')::uuid, gid, (x->>'position')::int, x->>'name', nullif(x->>'phone', ''),
         coalesce((x->>'whatsapp')::boolean, true), nullif(x->>'backup_name', ''), nullif(x->>'backup_phone', '')
    from jsonb_array_elements(g->'members') x
  on conflict (id) do update set
    position = excluded.position, name = excluded.name, phone = excluded.phone,
    whatsapp = excluded.whatsapp, backup_name = excluded.backup_name, backup_phone = excluded.backup_phone;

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

-- Everything the signed-in holder has, in the shape sync_save_group takes.
create or replace function public.sync_my_groups() returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id, 'name', g.name, 'amount', g.amount, 'fee', g.fee, 'frequency', g.frequency,
    'start_date', g.start_date, 'link_on', g.link_on, 'link_mode', g.link_mode, 'link_code', g.link_code,
    'completed_at', g.completed_at, 'created_at', g.created_at, 'version', g.version,
    'members', (select coalesce(jsonb_agg(jsonb_build_object(
                  'id', m.id, 'position', m.position, 'name', m.name, 'phone', m.phone, 'whatsapp', m.whatsapp,
                  'backup_name', m.backup_name, 'backup_phone', m.backup_phone) order by m.position), '[]')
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

revoke all on function public.sync_save_group(jsonb) from public;
revoke all on function public.sync_my_groups() from public;
grant execute on function public.sync_save_group(jsonb) to authenticated;
grant execute on function public.sync_my_groups() to authenticated;

-- ---------------------------------------------------------------- members' link
-- Step 1. Always: group, holder and the names to pick from.
-- When the holder shows the whole list, also everything that list needs, so
-- members see it straight away without the 4-digit step (as in the app).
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
      'people', (select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'turn', m.position) order by m.position)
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

-- Step 2 (own-status mode). Check the 4 digits, then return only that member's records.
create or replace function public.link_status(code text, member uuid, last4 text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  g public.groups;
  m public.members;
  recent int;
begin
  select * into g from public.groups where link_code = code and link_on;
  if not found then return jsonb_build_object('ok', false, 'reason', 'off'); end if;
  if not exists (select 1 from public.holders where id = g.holder_id and disabled_at is null) then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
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
    'ok', true, 'me', m.id,
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('turn', p.turn, 'member', p.member_id, 'amount', p.amount)), '[]')
                 from public.payments p where p.group_id = g.id and p.member_id = m.id),
    'payouts', (select coalesce(jsonb_agg(jsonb_build_object('turn', o.turn, 'member', o.member_id,
                   'amount', case when o.member_id = m.id then o.amount end)), '[]')
                from public.payouts o where o.group_id = g.id));
end $$;

revoke all on function public.link_group(text) from public;
revoke all on function public.link_status(text, uuid, text) from public;
grant execute on function public.link_group(text) to anon, authenticated;
grant execute on function public.link_status(text, uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------- admin
-- Who am I in the admin area: role and name, or nothing if not an admin.
create or replace function public.admin_me() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('role', a.role, 'name', coalesce(nullif(h.name, ''), u.email))
  from public.admins a join auth.users u on u.id = a.user_id left join public.holders h on h.id = a.user_id
  where a.user_id = auth.uid()
$$;
revoke all on function public.admin_me() from public;
grant execute on function public.admin_me() to authenticated;

-- Log each admin sign-in, as the admin page promises.
create or replace function public.admin_log_sign_in() returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  insert into public.admin_log (admin, action) values (auth.uid(), 'sign_in');
end $$;
revoke all on function public.admin_log_sign_in() from public;
grant execute on function public.admin_log_sign_in() to authenticated;

-- Total count for the holders table pager, with the same filters as admin_holders.
create or replace function public.admin_holders_count(search text default '', joined_days int default 30) returns bigint
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not an admin'; end if;
  return (select count(*) from public.holders h join auth.users u on u.id = h.id
          where h.created_at > now() - make_interval(days => joined_days)
            and (search = '' or h.name ilike '%' || search || '%' or u.email ilike '%' || search || '%'));
end $$;
revoke all on function public.admin_holders_count(text, int) from public;
grant execute on function public.admin_holders_count(text, int) to authenticated;
