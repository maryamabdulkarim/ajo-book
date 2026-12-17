export type Frequency = 'daily' | 'weekly' | 'monthly'

export type PayMethod = 'Cash' | 'Transfer'

export interface Contact {
  name: string
  phone: string
}

export interface Member {
  id: string
  name: string
  phone?: string
  whatsapp: boolean
  /** Someone to call if this person can't be reached (holder-only) */
  backup?: Contact
  /** First turn they pay for. People added partway through a round start later than 1. */
  joinedTurn?: number
  /** Set when the holder marks them as having stopped paying (holder-only) */
  stoppedAt?: string
  /** Half hand: a second person who shares this turn and half of each payment */
  partner?: Contact
  /** This turn is the holder's own */
  isHolder?: boolean
}

/** Someone removed partway through a round. Their payments stay in the group's records. */
export interface LeftMember extends Member {
  /** First turn they no longer pay for */
  leftTurn: number
  /** The turn they held before leaving */
  turn: number
}

export interface Payment {
  amount: number
  method: PayMethod
  /** When the money was paid */
  at: string
}

export interface Payout {
  /** What the person collected, after the holder fee */
  amount: number
  fee: number
  memberId: string
  at: string
}

export type ChangeKind =
  | 'create'
  | 'paid'
  | 'unpaid'
  | 'edit'
  | 'payout'
  | 'swap'
  | 'remind'
  | 'share'
  | 'person'
  | 'settings'
  | 'link'

export interface Change {
  at: string
  kind: ChangeKind
  text: string
}

export interface MembersLink {
  on: boolean
  /** What members can see: only their own status, or the whole list */
  mode: 'own' | 'whole'
  code: string
}

export interface Group {
  id: string
  name: string
  /** What each person pays per turn, in naira */
  amount: number
  /** Holder fee taken from each pay out, in naira */
  fee: number
  frequency: Frequency
  /** ISO date of the first collection */
  startDate: string
  /** People in turn order: members[0] collects at turn 1 */
  members: Member[]
  /** Payments by turn number (1-based), then by member id */
  payments: Record<number, Record<string, Payment>>
  /** Pay outs by turn number */
  payouts: Record<number, Payout>
  history: Change[]
  link: MembersLink
  /** People who left partway through this round */
  left?: LeftMember[]
  /** Money still owed from the last round, by member id */
  carried?: Record<string, number>
  /** Set on a finished round whose debts were carried into the next round */
  carriedTo?: { groupId: string; memberIds: string[] }
  /** Example groups stay on this phone and are never saved to the account */
  example?: boolean
  /** Set when the last turn is paid out */
  completedAt?: string
  createdAt: string
}

export type TextSize = 'normal' | 'big' | 'bigger'

export type Language = 'English' | 'Yorùbá' | 'Hausa' | 'Pidgin'

export interface AppState {
  holderName: string
  holderPhone?: string
  email?: string
  signedIn: boolean
  /** Set once the holder has got past the first-open flow */
  onboarded: boolean
  seenHomeScreenTip: boolean
  /** The three intro pages after the first splash */
  seenIntro?: boolean
  reminders: boolean
  language: Language
  /** Text size on this phone only (Account) */
  textSize?: TextSize
  groups: Group[]
  /** Last turn the holder saw for each group, to say "January has started" */
  seenTurn: Record<string, number>
  /** The signed-in account on the server */
  userId?: string
  /** Groups changed on this phone and not yet saved to the server */
  pending: string[]
  /** Groups deleted on this phone and not yet deleted on the server */
  deletedIds: string[]
  /** Name, phone, language or reminders changed and not yet saved */
  profileDirty?: boolean
  /** When records last reached the server */
  lastSync?: string
  /** When the holder last saved a backup file */
  lastBackup?: string
}
