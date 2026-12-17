import type { Frequency, Group } from './types'

const naira = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 })

export function money(n: number): string {
  return `₦${naira.format(n)}`
}

const periodWord: Record<Frequency, string> = {
  daily: 'Day',
  weekly: 'Week',
  monthly: 'Month',
}

export function periodLabel(f: Frequency): string {
  return periodWord[f]
}

/** Date that a given 1-based round falls on */
export function roundDate(g: Group, round: number): Date {
  const d = new Date(g.startDate)
  const i = round - 1
  if (g.frequency === 'daily') d.setDate(d.getDate() + i)
  else if (g.frequency === 'weekly') d.setDate(d.getDate() + i * 7)
  else d.setMonth(d.getMonth() + i)
  return d
}

export function roundName(g: Group, round: number): string {
  const d = roundDate(g, round)
  if (g.frequency === 'monthly') {
    return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  }
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  if (h < 12) return 'Good morning,'
  if (h < 17) return 'Good afternoon,'
  return 'Good evening,'
}

export function groupTotals(g: Group) {
  const pot = g.amount * g.members.length
  const collected = Object.values(g.payments).reduce((s, p) => s + p.amount, 0)
  const paidCount = g.members.filter((m) => {
    const p = g.payments[m.id]
    return p && p.amount >= g.amount
  }).length
  const turn = g.members[g.round - 1]
  return {
    pot,
    collected,
    paidCount,
    notPaidCount: g.members.length - paidCount,
    turn,
  }
}
