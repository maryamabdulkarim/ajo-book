import type { Group } from './types'

/** The example groups from the Figma screens, so a new holder can try the app first */
export function exampleGroups(): Group[] {
  const now = new Date()
  // Balogun Ajo is in month 2, so it started last month
  const balogunStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return [
    {
      id: 'ex-balogun',
      name: 'Balogun Ajo',
      amount: 40000,
      frequency: 'monthly',
      startDate: balogunStart.toISOString(),
      members: [
        { id: 'b1', name: 'Mama Chinedu', phone: '+2348031234501' },
        { id: 'b2', name: 'Sisi Blessing', phone: '+2348031234502' },
        { id: 'b3', name: 'Brother Femi', phone: '+2348031234503' },
        { id: 'b4', name: 'Iya Bose', phone: '+2348031234504' },
        { id: 'b5', name: 'Baba Segun', phone: '+2348031234505', messageBy: 'sms' },
      ],
      round: 2,
      payments: {
        b1: { amount: 40000, method: 'Transfer', at: now.toISOString() },
        b2: { amount: 40000, method: 'Transfer', at: now.toISOString() },
        b3: { amount: 40000, method: 'Cash', at: now.toISOString() },
      },
      paidOut: [1],
    },
    {
      id: 'ex-market',
      name: 'Market Women Daily',
      amount: 1000,
      frequency: 'daily',
      startDate: now.toISOString(),
      members: [
        { id: 'm1', name: 'Iya Aisha' },
        { id: 'm2', name: 'Mama Tunde' },
        { id: 'm3', name: 'Auntie Ngozi' },
        { id: 'm4', name: 'Iya Ramota' },
        { id: 'm5', name: 'Mama Ada' },
        { id: 'm6', name: 'Sisi Funke' },
        { id: 'm7', name: 'Mama Ibrahim' },
        { id: 'm8', name: 'Iya Kudi' },
      ],
      round: 1,
      payments: {},
      paidOut: [],
    },
  ]
}
