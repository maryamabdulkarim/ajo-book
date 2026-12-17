import { describe, expect, it } from 'vitest'
import { exampleGroups } from '../examples'
import { reducer, initialState } from '../store'
import { fromServer, isUuid, localDay, toServer, withUuids } from '../sync'
import type { AppState, Group } from '../types'

const real = (): Group => ({ ...exampleGroups()[0], example: undefined })

describe('sync shapes', () => {
  it('gives short ids server ids and keeps payments with the right people', () => {
    const g = real()
    const u = withUuids(g)
    expect(isUuid(u.id)).toBe(true)
    expect(u.members.every((m) => isUuid(m.id))).toBe(true)
    const first = Object.keys(g.payments)[0]
    const before = Object.keys(g.payments[Number(first)]).map((mid) => g.members.findIndex((m) => m.id === mid))
    const after = Object.keys(u.payments[Number(first)]).map((mid) => u.members.findIndex((m) => m.id === mid))
    expect(after).toEqual(before)
    expect(withUuids(u)).toBe(u)
  })
  it('round-trips a group through the server shape', () => {
    const g = withUuids(real())
    const back = fromServer(JSON.parse(JSON.stringify(toServer(g))))
    expect(back.members).toEqual(g.members.map((m) => ({ ...m, phone: m.phone || undefined, backup: m.backup })))
    expect(back.payments).toEqual(g.payments)
    expect(back.payouts).toEqual(g.payouts)
    expect(back.startDate).toBe(g.startDate)
    expect(back.link).toEqual(g.link)
  })
  it('keeps the start day the holder picked, whatever the time zone', () => {
    expect(localDay(new Date(2026, 0, 1).toISOString())).toBe('2026-01-01')
  })
})

describe('send queue', () => {
  const signedIn = (): AppState =>
    reducer({ ...initialState, groups: [real(), ...exampleGroups().slice(1).map((g) => ({ ...g, example: true }))] }, {
      type: 'signedIn',
      email: 'a@example.com',
      userId: 'u1',
    })

  it('queues real groups on sign-in, never examples', () => {
    const s = signedIn()
    expect(s.pending).toHaveLength(1)
    expect(s.groups.filter((g) => g.example).every((g) => !s.pending.includes(g.id))).toBe(true)
  })
  it('queues an edited group until that exact copy is sent', () => {
    let s = signedIn()
    const id = s.pending[0]
    s = reducer(s, { type: 'pushed', groups: s.groups.filter((g) => g.id === id), deleted: [], profile: true })
    expect(s.pending).toEqual([])
    s = reducer(s, { type: 'updateGroup', id, update: (g) => ({ ...g, name: 'New name' }) })
    expect(s.pending).toEqual([id])
    const sent = s.groups.filter((g) => g.id === id)
    s = reducer(s, { type: 'updateGroup', id, update: (g) => ({ ...g, name: 'Newer name' }) })
    s = reducer(s, { type: 'pushed', groups: sent, deleted: [], profile: false })
    expect(s.pending).toEqual([id])
  })
  it('queues a delete, and undo takes it back', () => {
    let s = signedIn()
    s = reducer(s, { type: 'pushed', groups: s.groups, deleted: [], profile: true })
    const before = s
    const id = s.pending[0] ?? s.groups.find((g) => !g.example)!.id
    s = reducer(s, { type: 'deleteGroup', id })
    expect(s.deletedIds).toEqual([id])
    s = reducer(s, { type: 'restore', state: before })
    expect(s.groups.some((g) => g.id === id)).toBe(true)
  })
  it('takes server copies but keeps anything still waiting to be sent', () => {
    let s = signedIn()
    const mine = s.groups.find((g) => !g.example)!
    const other = { ...withUuids({ ...exampleGroups()[1], example: undefined }), name: 'From the other phone' }
    s = reducer(s, { type: 'pulled', groups: [other] })
    expect(s.groups.map((g) => g.name)).toContain(mine.name)
    expect(s.groups.map((g) => g.name)).toContain('From the other phone')
  })
  it('marks name changes to send', () => {
    let s = signedIn()
    s = reducer(s, { type: 'pushed', groups: [], deleted: [], profile: true })
    expect(s.profileDirty).toBe(false)
    s = reducer(s, { type: 'set', patch: { holderName: 'Mama Bisi' } })
    expect(s.profileDirty).toBe(true)
  })
})
