import { dateInput, owes, paidAmount, payers, turnName } from './format'
import type { Group } from './types'

const cell = (v: string | number) => {
  const s = String(v)
  // Quote anything with commas, quotes or line breaks; stop spreadsheet apps reading text as a formula
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** One row per person per turn, then one row per pay out: opens in Excel, Google Sheets or WPS */
export function groupCsv(g: Group, turns: number[]): string {
  const rows: (string | number)[][] = [['Turn', 'Date', 'Person', 'Due', 'Paid', 'Still owed', 'Paid by', 'Paid on']]
  for (const t of turns) {
    for (const m of payers(g, t)) {
      const p = g.payments[t]?.[m.id]
      rows.push([t, turnName(g, t), m.name, g.amount, paidAmount(g, t, m.id), owes(g, t, m), p?.method ?? '', p?.at ? dateInput(new Date(p.at)) : ''])
    }
  }
  rows.push([])
  rows.push(['Turn', 'Date', 'Paid out to', 'Amount', 'Holder fee', '', '', 'Paid on'])
  for (const t of turns) {
    const o = g.payouts[t]
    if (!o) continue
    const who = [...g.members, ...(g.left ?? [])].find((m) => m.id === o.memberId)?.name ?? ''
    rows.push([t, turnName(g, t), who, o.amount, o.fee, '', '', dateInput(new Date(o.at))])
  }
  // A byte-order mark so Excel reads ₦ and accents correctly
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}

export function csvFileName(g: Group, now = new Date()): string {
  const slug = g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ajo'
  return `${slug}-records-${dateInput(now)}.csv`
}
