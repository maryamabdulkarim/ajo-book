export type Frequency = 'daily' | 'weekly' | 'monthly'

export type PayMethod = 'Cash' | 'Transfer'

export interface Member {
  id: string
  name: string
  phone?: string
  /** How they prefer a reminder message */
  messageBy?: 'whatsapp' | 'sms'
}

export interface Payment {
  amount: number
  method: PayMethod
  at: string
}

export interface Group {
  id: string
  name: string
  /** What each person pays per round, in naira */
  amount: number
  frequency: Frequency
  /** ISO date of the first round */
  startDate: string
  /** People in turn order: members[0] collects in round 1 */
  members: Member[]
  /** 1-based: which round is being collected now */
  round: number
  /** Payments for the current round, keyed by member id */
  payments: Record<string, Payment>
  /** Rounds that have been paid out, 1-based */
  paidOut: number[]
}

export interface AppState {
  holderName: string
  email?: string
  signedIn: boolean
  /** Set once the holder has got past the first-open flow */
  onboarded: boolean
  seenHomeScreenTip: boolean
  groups: Group[]
}
