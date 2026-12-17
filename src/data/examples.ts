import type { Group, Member, Payment } from './types'
import { linkCode } from './format'

function at(d: Date, h: number, m: number): string {
  const x = new Date(d)
  x.setHours(h, m, 0, 0)
  return x.toISOString()
}

/** The example groups from the Figma screens, so a new holder can try the app first */
export function exampleGroups(): Group[] {
  const now = new Date()
  const balogunStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const tailorsStart = new Date(now.getFullYear(), now.getMonth() - 8, 1)

  const balogun: Member[] = [
    { id: 'b1', name: 'Mama Chinedu', phone: '0803 555 1122', whatsapp: true },
    { id: 'b2', name: 'Sisi Blessing', phone: '0812 555 3344', whatsapp: true },
    {
      id: 'b3',
      name: 'Brother Femi',
      phone: '0706 555 5566',
      whatsapp: true,
      backup: { name: 'Mama Tola', phone: '0805 555 7788' },
    },
    { id: 'b4', name: 'Iya Bose', phone: '0809 555 4455', whatsapp: true },
    { id: 'b5', name: 'Baba Segun', phone: '0703 555 9900', whatsapp: false },
  ]
  const paidAll = (d: Date, method: Payment['method'] = 'Transfer') =>
    Object.fromEntries(balogun.map((m) => [m.id, { amount: 40000, method, at: at(d, 9, 0) }]))

  const tailors: Member[] = ['Mama Ruth', 'Uncle Gbenga', 'Sisi Kemi', 'Auntie Joy'].map((name, i) => ({
    id: `t${i + 1}`,
    name,
    whatsapp: true,
  }))

  return [
    {
      id: 'ex-balogun',
      name: 'Balogun Ajo',
      amount: 40000,
      fee: 0,
      frequency: 'monthly',
      startDate: balogunStart.toISOString(),
      createdAt: at(balogunStart, 8, 0),
      members: balogun,
      payments: {
        1: paidAll(balogunStart),
        2: {
          b1: { amount: 40000, method: 'Transfer', at: at(thisMonth, 9, 5) },
          b2: { amount: 40000, method: 'Transfer', at: at(thisMonth, 9, 30) },
          b3: { amount: 40000, method: 'Cash', at: at(thisMonth, 17, 12) },
        },
      },
      payouts: { 1: { amount: 200000, fee: 0, memberId: 'b1', at: at(balogunStart, 18, 40) } },
      history: [
        { at: at(thisMonth, 17, 12), kind: 'paid', text: 'You marked Brother Femi paid · Cash' },
        { at: at(thisMonth, 9, 30), kind: 'paid', text: 'You marked Sisi Blessing paid · Transfer' },
        { at: at(thisMonth, 9, 5), kind: 'paid', text: 'You marked Mama Chinedu paid · Transfer' },
        { at: at(balogunStart, 18, 40), kind: 'payout', text: 'You paid out ₦200,000 to Mama Chinedu' },
        { at: at(balogunStart, 8, 0), kind: 'create', text: 'You created Balogun Ajo' },
      ],
      link: { on: true, mode: 'own', code: 'balogun-demo' },
    },
    {
      id: 'ex-market',
      name: 'Market Women Daily',
      amount: 1000,
      fee: 0,
      frequency: 'daily',
      startDate: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(),
      createdAt: now.toISOString(),
      members: ['Iya Aisha', 'Mama Tunde', 'Auntie Ngozi', 'Iya Ramota', 'Mama Ada', 'Sisi Funke', 'Mama Ibrahim', 'Iya Kudi'].map(
        (name, i) => ({ id: `m${i + 1}`, name, whatsapp: true }),
      ),
      payments: {},
      payouts: {},
      history: [{ at: now.toISOString(), kind: 'create', text: 'You created Market Women Daily' }],
      link: { on: false, mode: 'own', code: linkCode('Market') },
    },
    {
      id: 'ex-tailors',
      name: 'Zone 4 Tailors',
      amount: 30000,
      fee: 0,
      frequency: 'monthly',
      startDate: tailorsStart.toISOString(),
      createdAt: at(tailorsStart, 8, 0),
      members: tailors,
      payments: Object.fromEntries(
        [1, 2, 3, 4].map((t) => {
          const d = new Date(tailorsStart.getFullYear(), tailorsStart.getMonth() + t - 1, 1)
          return [t, Object.fromEntries(tailors.map((m) => [m.id, { amount: 30000, method: 'Cash', at: at(d, 10, 0) }]))]
        }),
      ),
      payouts: Object.fromEntries(
        [1, 2, 3, 4].map((t) => {
          const d = new Date(tailorsStart.getFullYear(), tailorsStart.getMonth() + t - 1, 2)
          return [t, { amount: 120000, fee: 0, memberId: `t${t}`, at: at(d, 18, 0) }]
        }),
      ),
      history: [{ at: at(tailorsStart, 8, 0), kind: 'create', text: 'You created Zone 4 Tailors' }],
      link: { on: false, mode: 'own', code: linkCode('Zone') },
      completedAt: at(new Date(tailorsStart.getFullYear(), tailorsStart.getMonth() + 3, 2), 18, 0),
    },
  ]
}
