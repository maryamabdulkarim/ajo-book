import { describe, expect, it } from 'vitest'
import type { Group, Member } from '../types'
import {
  arrears,
  currentTurn,
  firstName,
  isPaid,
  money,
  owes,
  phoneDigits,
  totalOwed,
  turnDate,
  turnTotals,
} from '../format'

const people: Member[] = ['Ada', 'Bisi', 'Chika', 'Dayo'].map((name, i) => ({
  id: `m${i + 1}`,
  name,
  phone: `0803000000${i}`,
  whatsapp: true,
}))

function group(over: Partial<Group> = {}): Group {
  return {
    id: 'g',
    name: 'Test Ajo',
    amount: 10_000,
    fee: 0,
    frequency: 'monthly',
    startDate: '2026-01-31',
    members: people,
    payments: {},
    payouts: {},
    history: [],
    link: { on: false, mode: 'own', code: 'test' },
    createdAt: '2026-01-01T00:00:00Z',
    ...over,
  }
}

const pay = (amount: number) => ({ amount, method: 'Cash' as const, at: '2026-01-31T10:00:00Z' })

describe('turn dates', () => {
  it('keeps a monthly group on the last day of short months', () => {
    const g = group()
    expect(turnDate(g, 1).toDateString()).toBe(new Date(2026, 0, 31).toDateString())
    expect(turnDate(g, 2).toDateString()).toBe(new Date(2026, 1, 28).toDateString())
    expect(turnDate(g, 3).toDateString()).toBe(new Date(2026, 2, 31).toDateString())
    expect(turnDate(g, 4).toDateString()).toBe(new Date(2026, 3, 30).toDateString())
  })

  it('steps daily and weekly groups across month ends', () => {
    expect(turnDate(group({ frequency: 'daily', startDate: '2026-12-30' }), 3).toDateString()).toBe(
      new Date(2027, 0, 1).toDateString(),
    )
    expect(turnDate(group({ frequency: 'weekly', startDate: '2026-12-24' }), 2).toDateString()).toBe(
      new Date(2026, 11, 31).toDateString(),
    )
  })

  it('works out the current turn from today', () => {
    const g = group({ startDate: '2026-01-15' })
    expect(currentTurn(g, new Date(2026, 0, 1))).toBe(1)
    expect(currentTurn(g, new Date(2026, 1, 14))).toBe(1)
    expect(currentTurn(g, new Date(2026, 1, 15))).toBe(2)
    // never past the last person
    expect(currentTurn(g, new Date(2030, 0, 1))).toBe(4)
  })
})

describe('money owed', () => {
  it('counts full, part and missing payments', () => {
    const g = group({ payments: { 1: { m1: pay(10_000), m2: pay(4_000) } } })
    expect(owes(g, 1, people[0])).toBe(0)
    expect(owes(g, 1, people[1])).toBe(6_000)
    expect(owes(g, 1, people[2])).toBe(10_000)
    expect(isPaid(g, 1, people[0])).toBe(true)
    expect(isPaid(g, 1, people[1])).toBe(false)
  })

  it('never lets an overpayment push the collected total past the pot', () => {
    const g = group({ payments: { 1: { m1: pay(15_000) } } })
    const t = turnTotals(g, 1)
    expect(t.pot).toBe(40_000)
    expect(t.collected).toBe(10_000)
    expect(t.owed).toBe(30_000)
    expect(t.paidCount).toBe(1)
    expect(t.notPaidCount).toBe(3)
    expect(t.collector.id).toBe('m1')
    expect(owes(g, 1, people[0])).toBe(0)
  })

  it('lists who still owes from earlier turns', () => {
    const g = group({
      payments: {
        1: { m1: pay(10_000), m2: pay(10_000), m3: pay(10_000), m4: pay(2_500) },
        2: { m1: pay(10_000) },
      },
    })
    const a = arrears(g, 2)
    expect(a).toHaveLength(1)
    expect(a[0]).toMatchObject({ turn: 1, number: 4, owes: 7_500, paid: 2_500 })
    expect(totalOwed(g, 1)).toBe(7_500)
    expect(totalOwed(g, 2)).toBe(7_500 + 30_000)
  })
})

describe('words and numbers', () => {
  it('formats naira without kobo', () => {
    expect(money(200000)).toBe('₦200,000')
  })

  it('turns local phone numbers into +234', () => {
    expect(phoneDigits('0803 123 4567')).toBe('+2348031234567')
    expect(phoneDigits('+234 803 123 4567')).toBe('+2348031234567')
    expect(phoneDigits(undefined)).toBe('')
  })

  it('keeps titles like Mama with the name', () => {
    expect(firstName('Mama Chinedu')).toBe('Mama Chinedu')
    expect(firstName('Chinedu Obi')).toBe('Chinedu')
  })
})
