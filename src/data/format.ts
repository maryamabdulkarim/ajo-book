import { newUuid } from './sync'
import type { Frequency, Group, LeftMember, Member } from './types'

const naira = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 })

export function money(n: number): string {
  return `₦${naira.format(n)}`
}

export function periodLabel(f: Frequency): string {
  return f === 'daily' ? 'Day' : f === 'weekly' ? 'Week' : 'Month'
}

export function periodWord(f: Frequency): string {
  return periodLabel(f).toLowerCase()
}

/** Start of today, local time */
export function today(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/** Date a 1-based turn falls on */
export function turnDate(g: Group, turn: number): Date {
  // Read "2026-11-01" as a local date, not UTC midnight, so it never slips a day
  const [y, mo, da] = g.startDate.slice(0, 10).split('-').map(Number)
  const i = turn - 1
  if (g.frequency === 'daily') return new Date(y, mo - 1, da + i)
  if (g.frequency === 'weekly') return new Date(y, mo - 1, da + i * 7)
  // Monthly: a group that starts on the 31st collects on the last day of shorter months
  const lastDay = new Date(y, mo - 1 + i + 1, 0).getDate()
  return new Date(y, mo - 1 + i, Math.min(da, lastDay))
}

/** "December 2026" for monthly groups, "3 December" otherwise */
export function turnName(g: Group, turn: number): string {
  const d = turnDate(g, turn)
  if (g.frequency === 'monthly') return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}

/** "December" for monthly groups, "3 December" otherwise */
export function turnShort(g: Group, turn: number): string {
  const d = turnDate(g, turn)
  if (g.frequency === 'monthly') return d.toLocaleDateString('en-GB', { month: 'long' })
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}

export function shortMonthYear(d: Date): string {
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
}

/** Dates saved as "YYYY-MM-DD" are read as local days; full timestamps as they are */
export function toDate(d: Date | string): Date {
  if (d instanceof Date) return d
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-').map(Number)
    return new Date(y, m - 1, day)
  }
  return new Date(d)
}

export function longDate(d: Date | string): string {
  return toDate(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

export function dayMonth(d: Date | string): string {
  return toDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function clock(d: Date | string): string {
  return new Date(d)
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(' ', ' ')
    .toLowerCase()
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 12) return 'Good morning,'
  if (h < 17) return 'Good afternoon,'
  return 'Good evening,'
}

/** Turn being collected now, worked out from the date (1 … number of people) */
export function currentTurn(g: Group, now = today()): number {
  const n = Math.max(1, g.members.length)
  let t = 1
  while (t < n && turnDate(g, t + 1) <= now) t++
  return t
}

export function paidAmount(g: Group, turn: number, memberId: string): number {
  return g.payments[turn]?.[memberId]?.amount ?? 0
}

/** Whether someone pays into a turn: not before they joined, and not after they left */
export function paysIn(m: Member, turn: number): boolean {
  if (turn < (m.joinedTurn ?? 1)) return false
  const left = (m as LeftMember).leftTurn
  return left === undefined || turn < left
}

/** Everyone who pays into a turn, including people who left after it */
export function payers(g: Group, turn: number): Member[] {
  return [...g.members, ...(g.left ?? [])].filter((m) => paysIn(m, turn))
}

export function owes(g: Group, turn: number, m: Member): number {
  if (!paysIn(m, turn)) return 0
  return Math.max(0, g.amount - paidAmount(g, turn, m.id))
}

export function isPaid(g: Group, turn: number, m: Member): boolean {
  return owes(g, turn, m) === 0
}

export function turnTotals(g: Group, turn: number) {
  const who = payers(g, turn)
  const pot = g.amount * who.length
  const collected = who.reduce((s, m) => s + Math.min(g.amount, paidAmount(g, turn, m.id)), 0)
  const paidCount = who.filter((m) => isPaid(g, turn, m)).length
  return {
    pot,
    collected,
    owed: pot - collected,
    paidCount,
    notPaidCount: who.length - paidCount,
    collector: g.members[turn - 1],
  }
}

/** People who still owe for turns before `before` (number is 0 for people who have left) */
export function arrears(g: Group, before: number) {
  const out: { turn: number; member: Member; number: number; owes: number; paid: number }[] = []
  for (let t = 1; t < before; t++) {
    payers(g, t).forEach((m) => {
      const o = owes(g, t, m)
      if (o > 0) out.push({ turn: t, member: m, number: g.members.indexOf(m) + 1, owes: o, paid: paidAmount(g, t, m.id) })
    })
  }
  return out
}

/** Money owed from the last round, still not paid */
export function carriedOwed(g: Group, memberId: string): number {
  return g.carried?.[memberId] ?? 0
}

/** Everything one person owes: every turn up to `upTo`, plus anything carried from the last round */
export function personOwed(g: Group, m: Member, upTo: number): number {
  let s = carriedOwed(g, m.id)
  for (let t = 1; t <= upTo; t++) s += owes(g, t, m)
  return s
}

/** Turns before `before` that nobody has been paid out for yet */
export function missedPayouts(g: Group, before: number): number[] {
  const out: number[] = []
  for (let t = 1; t < before && t <= g.members.length; t++) if (!g.payouts[t]) out.push(t)
  return out
}

/** Whether every turn has been paid out */
export function allPaidOut(g: Group, payouts = g.payouts): boolean {
  for (let t = 1; t <= g.members.length; t++) if (!payouts[t]) return false
  return true
}

/** Everything still owed, across every turn up to and including `upTo` */
export function totalOwed(g: Group, upTo: number): number {
  let s = 0
  for (let t = 1; t <= upTo; t++) s += payers(g, t).reduce((a, m) => a + owes(g, t, m), 0)
  for (const v of Object.values(g.carried ?? {})) s += v
  return s
}

export function isComplete(g: Group): boolean {
  return Boolean(g.completedAt)
}

export function lastTurnDate(g: Group): Date {
  return turnDate(g, g.members.length)
}

/** Strip a phone number to digits for tel: and wa.me links (Nigerian 0… numbers get +234) */
export function phoneDigits(p?: string): string {
  if (!p) return ''
  let d = p.replace(/[^\d+]/g, '')
  if (d.startsWith('0')) d = '+234' + d.slice(1)
  return d
}

export function whatsappLink(phone: string | undefined, text: string): string {
  const d = phoneDigits(phone).replace('+', '')
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`
}

export function smsLink(phone: string | undefined, text: string): string {
  return `sms:${phoneDigits(phone)}?body=${encodeURIComponent(text)}`
}

/** Ids are UUIDs so groups and people can be saved to the server as they are */
export function uid(): string {
  return newUuid()
}

export function linkCode(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-')[0] || 'group'
  // 8 random letters and numbers, so links can't be guessed
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('')
  return `${slug}-${rand}`
}

export function firstName(name: string): string {
  const parts = name.trim().split(/\s+/)
  const titles = ['mama', 'baba', 'iya', 'sisi', 'brother', 'auntie', 'uncle', 'alhaji', 'alhaja', 'mr', 'mrs', 'chief']
  return parts.length > 1 && !titles.includes(parts[0].toLowerCase()) ? parts[0] : name.trim()
}

/** What each person still owes for a whole round (left people included), less anything moved to the next round */
export function roundDebts(g: Group): { member: Member; amount: number; turns: number[] }[] {
  const moved = new Set(g.carriedTo?.memberIds ?? [])
  const out: { member: Member; amount: number; turns: number[] }[] = []
  for (const m of [...g.members, ...(g.left ?? [])]) {
    if (moved.has(m.id)) continue
    let amount = carriedOwed(g, m.id)
    const turns: number[] = []
    for (let t = 1; t <= g.members.length; t++) {
      const o = owes(g, t, m)
      if (o > 0) {
        amount += o
        turns.push(t)
      }
    }
    if (amount > 0) out.push({ member: m, amount, turns })
  }
  return out
}

/** A date as YYYY-MM-DD for date inputs, in local time */
export function dateInput(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** A YYYY-MM-DD from a date input as a moment on that day: now if it is today, otherwise midday */
export function atDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  if (!y || !m || !d) return new Date()
  const now = new Date()
  if (dateInput(now) === day) return now
  return new Date(y, m - 1, d, 12)
}

/** "This month's turn", worded per how often the group collects */
export function thisTurn(g: Group): string {
  return g.frequency === 'daily' ? "Today's turn" : g.frequency === 'weekly' ? "This week's turn" : "This month's turn"
}
