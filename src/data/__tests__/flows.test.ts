import { describe, expect, it } from 'vitest'
import type { Group, Member } from '../types'
import { allPaidOut, arrears, missedPayouts, payers, personOwed, roundDebts, totalOwed, turnTotals } from '../format'
import { fromServer, toServer, withUuids } from '../sync'

const people: Member[] = ['Ada', 'Bisi', 'Chika', 'Dayo'].map((name, i) => ({ id: `m${i + 1}`, name, whatsapp: true }))
const paid = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, { amount: 10_000, method: 'Cash' as const, at: '2026-01-31T12:00:00.000Z' }]))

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

describe('someone who joins partway', () => {
  const late: Member = { id: 'm5', name: 'Efe', whatsapp: true, joinedTurn: 3 }
  const g = group({ members: [...people, late], payments: { 1: paid(['m1', 'm2', 'm3', 'm4']), 2: paid(['m1', 'm2', 'm3', 'm4']) } })

  it("doesn't owe for turns before they joined", () => {
    expect(arrears(g, 3)).toEqual([])
    expect(totalOwed(g, 2)).toBe(0)
  })
  it('keeps earlier pots the size they were', () => {
    expect(turnTotals(g, 2).pot).toBe(40_000)
    expect(turnTotals(g, 3).pot).toBe(50_000)
  })
  it('owes from their first turn', () => {
    expect(personOwed(g, late, 3)).toBe(10_000)
  })
})

describe('someone who left partway', () => {
  const left = { ...people[3], leftTurn: 2, turn: 4 }
  const g = group({ members: people.slice(0, 3), left: [left], payments: { 1: paid(['m1', 'm2', 'm3']) } })

  it('still owes for turns before they left, and nothing after', () => {
    expect(arrears(g, 3).filter((a) => a.member.id === 'm4')).toMatchObject([{ turn: 1, owes: 10_000, number: 0 }])
    expect(payers(g, 2).map((m) => m.id)).toEqual(['m1', 'm2', 'm3'])
  })
  it('keeps the pot they paid into', () => {
    expect(turnTotals(g, 1).pot).toBe(40_000)
    expect(turnTotals(g, 2).pot).toBe(30_000)
  })
  it('round-trips through the server shape with their payments', () => {
    const u = withUuids({ ...g, payments: { 1: paid(['m1', 'm4']) } })
    const back = fromServer(JSON.parse(JSON.stringify(toServer(u))))
    expect(back.left?.map((m) => [m.name, m.leftTurn, m.turn])).toEqual([['Dayo', 2, 4]])
    expect(back.payments).toEqual(u.payments)
  })
})

describe('pay outs', () => {
  it('finds turns nobody was paid out for', () => {
    const g = group({ payouts: { 1: { amount: 40_000, fee: 0, memberId: 'm1', at: '' } } })
    expect(missedPayouts(g, 4)).toEqual([2, 3])
    expect(allPaidOut(g)).toBe(false)
  })
})

describe('a new round', () => {
  it('counts money carried from the last round, and leaves out what moved on', () => {
    const g = group({ carried: { m2: 5_000 }, payments: { 1: paid(['m1', 'm2', 'm3', 'm4']) } })
    expect(personOwed(g, people[1], 1)).toBe(5_000)
    expect(totalOwed(g, 1)).toBe(5_000)
    const done = group({ carriedTo: { groupId: 'g2', memberIds: ['m1', 'm2'] } })
    expect(roundDebts(done).map((d) => d.member.id)).toEqual(['m3', 'm4'])
  })
  it('round-trips stopped paying and carried money', () => {
    const g = withUuids(group({ carried: { m2: 5_000 }, members: people.map((m, i) => (i === 0 ? { ...m, stoppedAt: '2026-03-01T00:00:00.000Z' } : m)) }))
    const back = fromServer(JSON.parse(JSON.stringify(toServer(g))))
    expect(back.members[0].stoppedAt).toBe('2026-03-01T00:00:00.000Z')
    expect(Object.values(back.carried ?? {})).toEqual([5_000])
  })
  it('round-trips shared turns and the holder as a member', () => {
    const g = withUuids(group({ members: people.map((m, i) => (i === 0 ? { ...m, partner: { name: 'Efe', phone: '0803' }, isHolder: true } : m)) }))
    const back = fromServer(JSON.parse(JSON.stringify(toServer(g))))
    expect(back.members[0]).toMatchObject({ partner: { name: 'Efe', phone: '0803' }, isHolder: true })
    expect(back.members[1].isHolder).toBeUndefined()
  })
})
