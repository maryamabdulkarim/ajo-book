import { createContext, useContext, useEffect, useReducer, type ReactNode } from 'react'
import { exampleGroups } from './examples'
import type { AppState, PayMethod } from './types'

const STORAGE_KEY = 'ajo-book:v1'

const initial: AppState = {
  holderName: '',
  signedIn: false,
  onboarded: false,
  seenHomeScreenTip: false,
  groups: [],
}

type Action =
  | { type: 'setName'; name: string }
  | { type: 'signIn'; email: string }
  | { type: 'finishOnboarding' }
  | { type: 'loadExamples' }
  | { type: 'dismissHomeScreenTip' }
  | { type: 'markPaid'; groupId: string; memberId: string; method: PayMethod }
  | { type: 'unmarkPaid'; groupId: string; memberId: string }
  | { type: 'setMethod'; groupId: string; memberId: string; method: PayMethod }

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'setName':
      return { ...state, holderName: action.name.trim() }
    case 'signIn':
      return { ...state, signedIn: true, email: action.email }
    case 'finishOnboarding':
      return { ...state, onboarded: true }
    case 'loadExamples': {
      const have = new Set(state.groups.map((g) => g.id))
      const extra = exampleGroups().filter((g) => !have.has(g.id))
      return { ...state, onboarded: true, groups: [...state.groups, ...extra] }
    }
    case 'dismissHomeScreenTip':
      return { ...state, seenHomeScreenTip: true }
    case 'markPaid':
      return {
        ...state,
        groups: state.groups.map((g) =>
          g.id !== action.groupId
            ? g
            : {
                ...g,
                payments: {
                  ...g.payments,
                  [action.memberId]: {
                    amount: g.amount,
                    method: action.method,
                    at: new Date().toISOString(),
                  },
                },
              },
        ),
      }
    case 'setMethod':
      return {
        ...state,
        groups: state.groups.map((g) => {
          const p = g.payments[action.memberId]
          if (g.id !== action.groupId || !p) return g
          return { ...g, payments: { ...g.payments, [action.memberId]: { ...p, method: action.method } } }
        }),
      }
    case 'unmarkPaid':
      return {
        ...state,
        groups: state.groups.map((g) => {
          if (g.id !== action.groupId) return g
          const payments = { ...g.payments }
          delete payments[action.memberId]
          return { ...g, payments }
        }),
      }
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...initial, ...JSON.parse(raw) }
  } catch {
    // Storage blocked or corrupt: start fresh rather than crash
  }
  return initial
}

const StoreContext = createContext<{ state: AppState; dispatch: (a: Action) => void } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore: records stay in memory for this visit
    }
  }, [state])

  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export function useGroup(id: string | undefined) {
  const { state } = useStore()
  return state.groups.find((g) => g.id === id)
}
