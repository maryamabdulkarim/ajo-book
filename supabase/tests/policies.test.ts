import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

// Runs the real migration in an in-memory Postgres with a stand-in for
// Supabase's auth schema, then checks who can see and change what.
const A = '11111111-1111-1111-1111-111111111111'
const B = '22222222-2222-2222-2222-222222222222'
const db = new PGlite({ extensions: { pgcrypto } })

async function as(uid: string, sql: string): Promise<unknown[] | string> {
  await db.exec(`select set_config('request.uid', '${uid}', false); set role ${uid ? 'authenticated' : 'anon'};`)
  try {
    return (await db.query(sql)).rows
  } catch (e) {
    return `ERR ${(e as Error).message}`
  } finally {
    await db.exec('reset role')
  }
}

let groupId = ''
let code = ''
let memberId = ''

beforeAll(async () => {
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create role anon; create role authenticated;
    grant usage on schema public to anon, authenticated;`)
  const dir = new URL('../migrations/', import.meta.url)
  await db.exec(readFileSync(new URL('20261217000000_init.sql', dir), 'utf8'))
  await db.exec('grant select, insert, update, delete on all tables in schema public to authenticated;')
  await db.exec(`insert into auth.users values ('${A}', 'a@example.com'), ('${B}', 'b@example.com');`)

  const g = (await as(A, `insert into groups (holder_id, name, amount, frequency, start_date, link_on)
    values ('${A}', 'Balogun Ajo', 40000, 'monthly', '2026-11-01', true) returning id, link_code`)) as { id: string; link_code: string }[]
  groupId = g[0].id
  code = g[0].link_code
  const m = (await as(A, `insert into members (group_id, position, name, phone)
    values ('${groupId}', 1, 'Iya Bose', '0803 123 4567') returning id`)) as { id: string }[]
  memberId = m[0].id
  await as(A, `insert into payments values ('${groupId}', 1, '${memberId}', 40000, 'Cash', now())`)
})

describe('holder privacy', () => {
  it('bumps the group version on each change', async () => {
    expect(await as(A, 'select version from groups')).toEqual([{ version: 3 }])
  })
  it('hides one holder’s groups from another', async () => {
    expect(await as(B, 'select * from groups')).toEqual([])
    expect(await as(B, 'select * from payments')).toEqual([])
  })
  it('stops another holder writing into my group', async () => {
    expect(await as(B, `insert into payments values ('${groupId}', 2, '${memberId}', 1, 'Cash', now())`)).toMatch(/row-level security/)
  })
  it('keeps change history from being edited or deleted', async () => {
    await as(A, `insert into changes (group_id, kind, text) values ('${groupId}', 'paid', 'You marked Iya Bose paid')`)
    expect(await as(A, `update changes set text = 'x' returning id`)).toEqual([])
    expect(await as(A, 'delete from changes returning id')).toEqual([])
  })
})

describe('members’ link', () => {
  it('gives the names to pick from, without phones', async () => {
    const r = (await as('', `select link_group('${code}') as r`)) as { r: { people: object[] } }[]
    expect(JSON.stringify(r[0].r)).not.toContain('0803')
    expect(r[0].r.people).toHaveLength(1)
  })
  it('needs the right last 4 digits, and limits guesses', async () => {
    const wrong = (await as('', `select link_status('${code}', '${memberId}', '0000') as r`)) as { r: { reason: string } }[]
    expect(wrong[0].r.reason).toBe('wrong')
    const right = (await as('', `select link_status('${code}', '${memberId}', '4567') as r`)) as { r: { ok: boolean } }[]
    expect(right[0].r.ok).toBe(true)
    for (let i = 0; i < 5; i++) await as('', `select link_status('${code}', '${memberId}', '0000')`)
    const locked = (await as('', `select link_status('${code}', '${memberId}', '4567') as r`)) as { r: { reason: string } }[]
    expect(locked[0].r.reason).toBe('too_many')
  })
  it('never lets the public read tables directly', async () => {
    expect(await as('', 'select * from payments')).toMatch(/permission denied/)
  })
})

describe('admin', () => {
  it('refuses people who are not admins', async () => {
    expect(await as(A, 'select admin_overview()')).toMatch(/not an admin/)
  })
  it('gives admins counts and accounts, and logs disabling', async () => {
    await db.exec(`insert into admins values ('${B}', 'owner')`)
    const o = (await as(B, 'select admin_overview() as o')) as { o: { holders: number; active_groups: number } }[]
    expect(o[0].o).toMatchObject({ holders: 2, active_groups: 1 })
    await as(B, `select admin_set_disabled('${A}', true)`)
    expect(await as(A, 'select name from groups')).toEqual([])
    expect((await db.query('select action from admin_log')).rows).toEqual([{ action: 'disable' }])
  })
})

describe('delete all', () => {
  it('removes the account and everything in it', async () => {
    await as(A, 'select delete_my_account()')
    const left = (await db.query('select (select count(*) from groups)::int as g, (select count(*) from auth.users)::int as u')).rows
    expect(left).toEqual([{ g: 0, u: 1 }])
  })
})
