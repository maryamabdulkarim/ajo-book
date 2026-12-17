import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

// Runs both migrations (the second twice, as it must be safe to re-run) and checks
// that sync round-trips a group and the members' link returns only what it should.
const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'
const G = '33333333-3333-3333-3333-333333333333'
const M1 = '44444444-4444-4444-4444-444444444441'
const M2 = '44444444-4444-4444-4444-444444444442'
const db = new PGlite({ extensions: { pgcrypto } })

async function as(uid: string, sql: string, params: unknown[] = []): Promise<unknown[] | string> {
  await db.exec(`select set_config('request.uid', '${uid}', false); set role ${uid ? 'authenticated' : 'anon'};`)
  try {
    return (await db.query(sql, params)).rows
  } catch (e) {
    return `ERR ${(e as Error).message}`
  } finally {
    await db.exec('reset role')
  }
}

const group = (over: Record<string, unknown> = {}) => ({
  id: G,
  name: 'Balogun Ajo',
  amount: 40000,
  fee: 1000,
  frequency: 'monthly',
  start_date: '2026-11-01',
  link_on: true,
  link_mode: 'own',
  link_code: 'balogun-abcd1234',
  completed_at: null,
  created_at: '2026-11-01T08:00:00Z',
  members: [
    { id: M1, position: 1, name: 'Iya Bose', phone: '0803 123 4567', whatsapp: true },
    { id: M2, position: 2, name: 'Baba Segun', phone: '0703 555 9900', whatsapp: false, backup_name: 'Mama Tola', backup_phone: '0805' },
  ],
  payments: [
    { turn: 1, member_id: M1, amount: 40000, method: 'Cash', paid_at: '2026-11-02T09:00:00Z' },
    { turn: 1, member_id: M2, amount: 20000, method: 'Transfer', paid_at: '2026-11-03T09:00:00Z' },
  ],
  payouts: [{ turn: 1, member_id: M1, amount: 79000, fee: 1000, paid_at: '2026-11-05T09:00:00Z' }],
  history: [
    { at: '2026-11-02T09:00:00Z', kind: 'paid', text: 'You marked Iya Bose paid' },
    { at: '2026-11-01T08:00:00Z', kind: 'create', text: 'You made the group' },
  ],
  ...over,
})

type Json = Record<string, unknown>
const one = async (uid: string, sql: string, params: unknown[] = []) => {
  const r = await as(uid, sql, params)
  if (typeof r === 'string') throw new Error(r)
  return (r[0] as { r: Json }).r
}

beforeAll(async () => {
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create role anon; create role authenticated;
    grant usage on schema public to anon, authenticated;
    grant usage on schema auth to anon, authenticated;`)
  const dir = new URL('../migrations/', import.meta.url)
  await db.exec(readFileSync(new URL('20261217000000_init.sql', dir), 'utf8'))
  const second = readFileSync(new URL('20261217010000_sync_and_link.sql', dir), 'utf8')
  await db.exec(second)
  await db.exec(second)
  const third = readFileSync(new URL('20261217020000_flow_details.sql', dir), 'utf8')
  await db.exec(third)
  await db.exec(third)
  await db.exec('grant select, insert, update, delete on all tables in schema public to authenticated;')
  await db.exec(`insert into auth.users values ('${A}', 'a@example.com'), ('${B}', 'b@example.com');`)
  await db.exec(`update holders set name = 'Mama Kemi', phone = '0801 000 0000' where id = '${A}'`)
})

describe('sync', () => {
  it('saves a whole group and gives it back the same', async () => {
    await one(A, 'select sync_save_group($1) as r', [group()])
    const [g] = (await one(A, 'select sync_my_groups() as r')) as unknown as Json[]
    expect(g).toMatchObject({ id: G, name: 'Balogun Ajo', start_date: '2026-11-01', link_code: 'balogun-abcd1234' })
    expect(g.members).toHaveLength(2)
    expect(g.payments).toHaveLength(2)
    expect(g.payouts).toHaveLength(1)
    expect(g.history).toHaveLength(2)
  })
  it('replaces people and payments on the next save, and only adds new history', async () => {
    const g = group()
    await one(A, 'select sync_save_group($1) as r', [
      {
        ...g,
        name: 'Balogun Ajo 2027',
        members: [g.members[0]],
        payments: [g.payments[0]],
        history: [{ at: '2026-11-10T09:00:00Z', kind: 'person', text: 'You removed Baba Segun' }, ...g.history],
      },
    ])
    const [s] = (await one(A, 'select sync_my_groups() as r')) as unknown as Json[]
    expect(s.name).toBe('Balogun Ajo 2027')
    expect(s.members).toHaveLength(1)
    expect(s.payments).toHaveLength(1)
    expect(s.history).toHaveLength(3)
  })
  it('keeps when people joined, who left, who stopped paying and what was carried over', async () => {
    const g = group()
    const LEFT = '44444444-4444-4444-4444-444444444443'
    const extra = {
      left: [{ id: LEFT, position: 3, name: 'Tunde', phone: '0802 111 2222', whatsapp: true, joined_turn: 1, left_turn: 2 }],
      left_payments: [{ turn: 1, member_id: LEFT, amount: 40000, method: 'Cash', paid_at: '2026-11-02T09:00:00Z' }],
      stopped: { [M1]: '2026-11-20T09:00:00Z' },
      carried: { [M2]: 15000 },
    }
    await one(A, 'select sync_save_group($1) as r', [
      { ...g, members: [g.members[0], { ...g.members[1], joined_turn: 2 }], extra },
    ])
    const [s] = (await one(A, 'select sync_my_groups() as r')) as unknown as Json[]
    expect((s.members as Json[]).map((m) => m.joined_turn)).toEqual([1, 2])
    expect(s.extra).toEqual(extra)
    // An older app that sends no extra leaves an empty one, not an error
    await one(A, 'select sync_save_group($1) as r', [g])
    const [t] = (await one(A, 'select sync_my_groups() as r')) as unknown as Json[]
    expect(t.extra).toEqual({})
    expect((t.members as Json[]).map((m) => m.joined_turn)).toEqual([1, 1])
  })
  it('stops another holder overwriting or reading my group', async () => {
    expect(await as(B, 'select sync_save_group($1)', [group({ name: 'Hijacked' })])).toMatch(/row-level security|ERR/)
    expect(await one(B, 'select sync_my_groups() as r')).toEqual([])
  })
})

describe('members’ link', () => {
  it('own mode: names only until the 4 digits match, then only that person', async () => {
    const step1 = await one('', `select link_group('balogun-abcd1234') as r`)
    expect(step1).toMatchObject({ on: true, mode: 'own', holder: 'Mama Kemi', payments: null })
    expect(JSON.stringify(step1)).not.toContain('0803')
    const ok = await one('', `select link_status('balogun-abcd1234', '${M1}', '4567') as r`)
    expect(ok.ok).toBe(true)
    expect((ok.payments as Json[]).every((p) => p.member === M1)).toBe(true)
  })
  it('whole mode: the list and who has paid, still without phones', async () => {
    await one(A, 'select sync_save_group($1) as r', [group({ link_mode: 'whole' })])
    const r = await one('', `select link_group('balogun-abcd1234') as r`)
    expect(r.payments).toHaveLength(2)
    expect(JSON.stringify(r)).not.toContain('0803')
    expect(JSON.stringify(r)).not.toContain('0805')
    expect((r.people as Json[]).map((p) => p.joined)).toEqual([1, 1])
  })
  it('turned off: says so', async () => {
    await one(A, 'select sync_save_group($1) as r', [group({ link_on: false })])
    expect(await one('', `select link_group('balogun-abcd1234') as r`)).toMatchObject({ on: false })
  })
})

describe('admin', () => {
  it('tells admins who they are and logs sign-ins, and tells others nothing', async () => {
    expect(await one(B, 'select admin_me() as r')).toBeNull()
    await db.exec(`insert into admins values ('${B}', 'owner')`)
    expect(await one(B, 'select admin_me() as r')).toMatchObject({ role: 'owner', name: 'b@example.com' })
    await as(B, 'select admin_log_sign_in()')
    expect((await db.query(`select action from admin_log`)).rows).toEqual([{ action: 'sign_in' }])
    const n = (await as(B, `select admin_holders_count('', 36500) as n`)) as { n: number }[]
    expect(Number(n[0].n)).toBe(2)
  })
})
