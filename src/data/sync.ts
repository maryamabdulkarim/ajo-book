import type { Change, ChangeKind, Frequency, Group, LeftMember, Member, PayMethod, Payment, Payout } from './types'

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
    joined_turn?: number | null
  }[]
  payments: ServerPayment[]
  payouts: { turn: number; member_id: string; amount: number; fee: number; paid_at: string }[]
  history: { at: string; kind: string; text: string }[]
  /** Holder-only details that have no column of their own (needs migration 5; older servers ignore it) */
  extra?: ServerExtra | null
}

interface ServerPayment {
  turn: number
  member_id: string
  amount: number
  method: PayMethod
  paid_at: string
}

export interface ServerExtra {
  /** People who left partway through, with the turn they stopped paying from */
  left?: (ServerGroup['members'][number] & { left_turn: number })[]
  /** Payments made by people who have left (they are no longer in the members table) */
  left_payments?: ServerPayment[]
  /** Member id → when the holder marked them as stopped paying */
  stopped?: Record<string, string>
  /** Member id → money owed from the last round */
  carried?: Record<string, number>
  carried_to?: { group_id: string; member_ids: string[] }
  /** Member id → the second person sharing that turn (half hand) */
  partners?: Record<string, { name: string; phone: string }>
  /** The member who is the holder herself */
  holder_member?: string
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

const memberToServer = (m: Member, position: number) => ({
  id: m.id,
  position,
  name: clip(m.name),
  phone: m.phone || null,
  whatsapp: m.whatsapp,
  backup_name: m.backup?.name || null,
  backup_phone: m.backup?.phone || null,
  joined_turn: m.joinedTurn ?? 1,
})

export function toServer(g: Group): ServerGroup {
  const known = new Set(g.members.map((m) => m.id))
  const leftIds = new Set((g.left ?? []).map((m) => m.id))
  const allPayments = Object.entries(g.payments).flatMap(([turn, byMember]) =>
    Object.entries(byMember)
      .filter(([, p]) => p.amount > 0)
      .map(([mid, p]) => ({ turn: Number(turn), member_id: mid, amount: p.amount, method: p.method, paid_at: p.at })),
  )
  const stopped = Object.fromEntries(g.members.filter((m) => m.stoppedAt).map((m) => [m.id, m.stoppedAt!]))
  const extra: ServerExtra = {}
  if (g.left?.length) {
    extra.left = g.left.map((m) => ({ ...memberToServer(m, m.turn), left_turn: m.leftTurn }))
    extra.left_payments = allPayments.filter((p) => leftIds.has(p.member_id))
  }
  if (Object.keys(stopped).length) extra.stopped = stopped
  const partners = Object.fromEntries(g.members.filter((m) => m.partner).map((m) => [m.id, { name: clip(m.partner!.name), phone: m.partner!.phone }]))
  if (Object.keys(partners).length) extra.partners = partners
  const me = g.members.find((m) => m.isHolder)
  if (me) extra.holder_member = me.id
  if (g.carried && Object.keys(g.carried).length) extra.carried = g.carried
  if (g.carriedTo) extra.carried_to = { group_id: g.carriedTo.groupId, member_ids: g.carriedTo.memberIds }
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
    members: g.members.map((m, i) => memberToServer(m, i + 1)),
    payments: allPayments.filter((p) => known.has(p.member_id)),
    payouts: Object.entries(g.payouts)
      .filter(([, o]) => known.has(o.memberId))
      .map(([turn, o]) => ({ turn: Number(turn), member_id: o.memberId, amount: o.amount, fee: o.fee, paid_at: o.at })),
    history: g.history.map((c) => ({ at: c.at, kind: c.kind, text: c.text })),
    extra,
  }
}

const memberFromServer = (m: ServerGroup['members'][number]): Member => ({
  id: m.id,
  name: m.name,
  phone: m.phone ?? undefined,
  whatsapp: m.whatsapp,
  backup: m.backup_name || m.backup_phone ? { name: m.backup_name ?? '', phone: m.backup_phone ?? '' } : undefined,
  ...(m.joined_turn && m.joined_turn > 1 ? { joinedTurn: m.joined_turn } : {}),
})

export function fromServer(s: ServerGroup): Group {
  const extra = s.extra ?? {}
  const members: Member[] = [...s.members]
    .sort((a, b) => a.position - b.position)
    .map((m) => {
      const member = memberFromServer(m)
      const stopped = extra.stopped?.[m.id]
      const partner = extra.partners?.[m.id]
      return {
        ...member,
        ...(stopped ? { stoppedAt: stopped } : {}),
        ...(partner ? { partner } : {}),
        ...(extra.holder_member === m.id ? { isHolder: true } : {}),
      }
    })
  const left: LeftMember[] = (extra.left ?? []).map((m) => ({ ...memberFromServer(m), leftTurn: m.left_turn, turn: m.position }))
  const payments: Record<number, Record<string, Payment>> = {}
  for (const p of [...s.payments, ...(extra.left_payments ?? [])]) {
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
    ...(left.length ? { left } : {}),
    ...(extra.carried && Object.keys(extra.carried).length ? { carried: extra.carried } : {}),
    ...(extra.carried_to ? { carriedTo: { groupId: extra.carried_to.group_id, memberIds: extra.carried_to.member_ids } } : {}),
  }
}

/**
 * Groups made before sign-in have short ids. The server needs UUIDs, so give the
 * group and its people new ones, carrying payments and pay outs across.
 * Returns the same object when nothing needed changing.
 */
export function withUuids(g: Group): Group {
  const everyone = [...g.members, ...(g.left ?? [])]
  if (isUuid(g.id) && everyone.every((m) => isUuid(m.id))) return g
  const map = new Map(everyone.map((m) => [m.id, isUuid(m.id) ? m.id : newUuid()]))
  const re = (id: string) => map.get(id) ?? id
  return {
    ...g,
    id: isUuid(g.id) ? g.id : newUuid(),
    members: g.members.map((m) => ({ ...m, id: re(m.id) })),
    payments: Object.fromEntries(
      Object.entries(g.payments).map(([t, byMember]) => [t, Object.fromEntries(Object.entries(byMember).map(([mid, p]) => [re(mid), p]))]),
    ),
    payouts: Object.fromEntries(Object.entries(g.payouts).map(([t, o]) => [t, { ...o, memberId: re(o.memberId) }])),
    ...(g.left ? { left: g.left.map((m) => ({ ...m, id: re(m.id) })) } : {}),
    ...(g.carried ? { carried: Object.fromEntries(Object.entries(g.carried).map(([mid, v]) => [re(mid), v])) } : {}),
  }
}
