import type { Change, ChangeKind, Frequency, Group, Member, PayMethod, Payment, Payout } from './types'

/** The shape sync_save_group takes and sync_my_groups returns */
export interface ServerGroup {
  id: string
  name: string
  amount: number
  fee: number
  frequency: Frequency
  start_date: string
  link_on: boolean
  link_mode: 'own' | 'whole'
  link_code: string
  completed_at: string | null
  created_at: string
  version?: number
  members: {
    id: string
    position: number
    name: string
    phone?: string | null
    whatsapp: boolean
    backup_name?: string | null
    backup_phone?: string | null
  }[]
  payments: { turn: number; member_id: string; amount: number; method: PayMethod; paid_at: string }[]
  payouts: { turn: number; member_id: string; amount: number; fee: number; paid_at: string }[]
  history: { at: string; kind: string; text: string }[]
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(id: string): boolean {
  return UUID_RE.test(id)
}

export function newUuid(): string {
  const c: Crypto = globalThis.crypto
  if (typeof c.randomUUID === 'function') return c.randomUUID()
  // Older phones and plain-http pages: RFC 4122 version 4 from getRandomValues
  const b = c.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** The calendar day the holder picked, as YYYY-MM-DD in their own time zone */
export function localDay(iso: string): string {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Back from YYYY-MM-DD to local midnight, as the app stores it */
export function fromLocalDay(day: string): string {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toISOString()
}

const clip = (s: string) => s.trim().slice(0, 80) || '?'

export function toServer(g: Group): ServerGroup {
  const known = new Set(g.members.map((m) => m.id))
  return {
    id: g.id,
    name: clip(g.name),
    amount: g.amount,
    fee: g.fee,
    frequency: g.frequency,
    start_date: localDay(g.startDate),
    link_on: g.link.on,
    link_mode: g.link.mode,
    link_code: g.link.code,
    completed_at: g.completedAt ?? null,
    created_at: g.createdAt,
    members: g.members.map((m, i) => ({
      id: m.id,
      position: i + 1,
      name: clip(m.name),
      phone: m.phone || null,
      whatsapp: m.whatsapp,
      backup_name: m.backup?.name || null,
      backup_phone: m.backup?.phone || null,
    })),
    payments: Object.entries(g.payments).flatMap(([turn, byMember]) =>
      Object.entries(byMember)
        .filter(([mid, p]) => known.has(mid) && p.amount > 0)
        .map(([mid, p]) => ({ turn: Number(turn), member_id: mid, amount: p.amount, method: p.method, paid_at: p.at })),
    ),
    payouts: Object.entries(g.payouts)
      .filter(([, o]) => known.has(o.memberId))
      .map(([turn, o]) => ({ turn: Number(turn), member_id: o.memberId, amount: o.amount, fee: o.fee, paid_at: o.at })),
    history: g.history.map((c) => ({ at: c.at, kind: c.kind, text: c.text })),
  }
}

export function fromServer(s: ServerGroup): Group {
  const members: Member[] = [...s.members]
    .sort((a, b) => a.position - b.position)
    .map((m) => ({
      id: m.id,
      name: m.name,
      phone: m.phone ?? undefined,
      whatsapp: m.whatsapp,
      backup: m.backup_name || m.backup_phone ? { name: m.backup_name ?? '', phone: m.backup_phone ?? '' } : undefined,
    }))
  const payments: Record<number, Record<string, Payment>> = {}
  for (const p of s.payments) {
    ;(payments[p.turn] ??= {})[p.member_id] = { amount: p.amount, method: p.method, at: new Date(p.paid_at).toISOString() }
  }
  const payouts: Record<number, Payout> = {}
  for (const o of s.payouts) {
    payouts[o.turn] = { amount: o.amount, fee: o.fee, memberId: o.member_id, at: new Date(o.paid_at).toISOString() }
  }
  const history: Change[] = s.history.map((c) => ({ at: new Date(c.at).toISOString(), kind: c.kind as ChangeKind, text: c.text }))
  return {
    id: s.id,
    name: s.name,
    amount: s.amount,
    fee: s.fee,
    frequency: s.frequency,
    startDate: fromLocalDay(s.start_date),
    members,
    payments,
    payouts,
    history,
    link: { on: s.link_on, mode: s.link_mode, code: s.link_code },
    completedAt: s.completed_at ? new Date(s.completed_at).toISOString() : undefined,
    createdAt: new Date(s.created_at).toISOString(),
  }
}

/**
 * Groups made before sign-in have short ids. The server needs UUIDs, so give the
 * group and its people new ones, carrying payments and pay outs across.
 * Returns the same object when nothing needed changing.
 */
export function withUuids(g: Group): Group {
  if (isUuid(g.id) && g.members.every((m) => isUuid(m.id))) return g
  const map = new Map(g.members.map((m) => [m.id, isUuid(m.id) ? m.id : newUuid()]))
  const re = (id: string) => map.get(id) ?? id
  return {
    ...g,
    id: isUuid(g.id) ? g.id : newUuid(),
    members: g.members.map((m) => ({ ...m, id: re(m.id) })),
    payments: Object.fromEntries(
      Object.entries(g.payments).map(([t, byMember]) => [t, Object.fromEntries(Object.entries(byMember).map(([mid, p]) => [re(mid), p]))]),
    ),
    payouts: Object.fromEntries(Object.entries(g.payouts).map(([t, o]) => [t, { ...o, memberId: re(o.memberId) }])),
  }
}
