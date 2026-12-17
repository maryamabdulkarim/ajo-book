import { afterEach, describe, expect, it } from 'vitest'
import { missingKeys, setLanguage, t } from '../../i18n'
import { makeBackup, mergeBackup, readBackup } from '../backup'
import { groupCsv } from '../csv'
import { initialState } from '../store'
import type { Group } from '../types'

const g: Group = {
  id: 'g1',
  name: 'Balogun, Ajo',
  amount: 10_000,
  fee: 0,
  frequency: 'monthly',
  startDate: '2026-01-01',
  members: [
    { id: 'a', name: '=Ada', whatsapp: true },
    { id: 'b', name: 'Bisi "B"', whatsapp: true },
  ],
  payments: { 1: { a: { amount: 10_000, method: 'Cash', at: '2026-01-02T12:00:00.000Z' } } },
  payouts: { 1: { amount: 20_000, fee: 0, memberId: 'a', at: '2026-01-03T12:00:00.000Z' } },
  history: [],
  link: { on: false, mode: 'own', code: 'x' },
  createdAt: '2026-01-01T00:00:00Z',
}

describe('translations', () => {
  afterEach(() => setLanguage('English'))
  it('every language has every key', () => {
    for (const [lang, missing] of Object.entries(missingKeys())) expect(missing, lang).toEqual([])
  })
  it('fills slots, and falls back to English', () => {
    setLanguage('Pidgin')
    expect(t('Owes {amount}', { amount: '₦5,000' })).toBe('E dey owe ₦5,000')
    expect(t('Something not translated')).toBe('Something not translated')
    setLanguage('Hausa')
    expect(t('{n} paid', { n: 3 })).toBe('3 sun biya')
  })
})

describe('spreadsheet', () => {
  it('quotes commas and quotes, and stops names being read as formulas', () => {
    const csv = groupCsv(g, [1])
    expect(csv.startsWith('\ufeffTurn,')).toBe(true)
    expect(csv).toContain("'=Ada")
    expect(csv).toContain('"Bisi ""B"""')
    expect(csv).toContain('Paid out to')
  })
})

describe('backup file', () => {
  it('round-trips real groups and leaves example groups out', () => {
    const state = { ...initialState, holderName: 'Mama Bisi', groups: [g, { ...g, id: 'ex', example: true }] }
    const r = readBackup(makeBackup(state))
    expect('error' in r).toBe(false)
    if ('error' in r) return
    expect(r.groups.map((x) => x.id)).toEqual(['g1'])
    expect(mergeBackup([{ ...g, name: 'old' }, { ...g, id: 'other' }], r.groups).map((x) => [x.id, x.name])).toEqual([
      ['g1', 'Balogun, Ajo'],
      ['other', 'Balogun, Ajo'],
    ])
  })
  it('says plainly when a file is not a backup', () => {
    expect(readBackup('hello')).toEqual({ error: "This isn't an Ajo Book backup file." })
    expect(readBackup('{"app":"ajo-book","groups":[{"id":1}]}')).toEqual({ error: 'This backup file is damaged. Try another copy.' })
  })
})
