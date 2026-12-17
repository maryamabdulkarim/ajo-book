import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { exampleGroups } from './examples'
import type { AppState, ChangeKind, Group } from './types'

const STORAGE_KEY = 'ajo-book:v2'

export const initialState: AppState = {
  holderName: '',
  signedIn: false,
  onboarded: false,
  seenHomeScreenTip: false,
  reminders: true,
  language: 'English',
  groups: [],
  seenTurn: {},
}

type Action =
  | { type: 'set'; patch: Partial<AppState> }
  | { type: 'loadExamples' }
  | { type: 'removeExamples' }
  | { type: 'addGroup'; group: Group }
  | { type: 'deleteGroup'; id: string }
  | { type: 'deleteAll' }
  | { type: 'restore'; state: AppState }
  | { type: 'updateGroup'; id: string; update: (g: Group) => Group; log?: { kind: ChangeKind; text: string } }

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'set':
      return { ...state, ...action.patch }
    case 'loadExamples': {
      const have = new Set(state.groups.map((g) => g.id))
      const extra = exampleGroups()
        .filter((g) => !have.has(g.id))
        .map((g) => ({ ...g, example: true }))
      return { ...state, onboarded: true, groups: [...state.groups, ...extra] }
    }
    case 'removeExamples':
      return { ...state, groups: state.groups.filter((g) => !g.example) }
    case 'addGroup':
      return { ...state, groups: [action.group, ...state.groups] }
    case 'deleteGroup':
      return { ...state, groups: state.groups.filter((g) => g.id !== action.id) }
    case 'deleteAll':
      return { ...initialState, holderName: state.holderName, onboarded: true, seenHomeScreenTip: true }
    case 'restore':
      return action.state
    case 'updateGroup':
      return {
        ...state,
        groups: state.groups.map((g) => {
          if (g.id !== action.id) return g
          const next = action.update(g)
          if (!action.log) return next
          return { ...next, history: [{ at: new Date().toISOString(), ...action.log }, ...next.history] }
        }),
      }
  }
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...initialState, ...JSON.parse(raw) }
  } catch {
    // Storage blocked or corrupt: start fresh rather than crash
  }
  return initialState
}

export interface Toast {
  text: string
  icon?: 'check' | 'swap' | 'copy' | 'undo' | 'saved' | 'calendar'
  /** State to go back to if the holder taps Undo */
  undo?: AppState
}

interface Store {
  state: AppState
  dispatch: (a: Action) => void
  toast: Toast | null
  /** Show one line above the bottom buttons; with undo=true, Undo puts back the state from before the change */
  notify: (text: string, opts?: { icon?: Toast['icon']; undoable?: boolean }) => void
  /** Dispatch a change and remember the state before it, so a toast can undo it */
  change: (a: Action, text: string, icon?: Toast['icon']) => void
  dismissToast: () => void
  undo: () => void
  online: boolean
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  const [toast, setToast] = useState<Toast | null>(null)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore: records stay in memory for this visit
    }
  }, [state])

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  const show = useCallback((t: Toast) => {
    setToast(t)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), 10000)
  }, [])

  const notify = useCallback<Store['notify']>(
    (text, opts) => show({ text, icon: opts?.icon, undo: opts?.undoable ? stateRef.current : undefined }),
    [show],
  )

  const change = useCallback<Store['change']>(
    (a, text, icon = 'check') => {
      const before = stateRef.current
      dispatch(a)
      show({ text, icon, undo: before })
    },
    [show],
  )

  const dismissToast = useCallback(() => setToast(null), [])

  const undo = useCallback(() => {
    setToast((t) => {
      if (t?.undo) dispatch({ type: 'restore', state: t.undo })
      return null
    })
  }, [])

  const value = useMemo(
    () => ({ state, dispatch, toast, notify, change, dismissToast, undo, online }),
    [state, toast, notify, change, dismissToast, undo, online],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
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
