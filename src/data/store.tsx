import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { exampleGroups } from './examples'
import { withUuids } from './sync'
import { linkSignIn } from './backend'
import { useSync } from './useSync'
import { writeUpcoming } from './phoneReminders'
import { setLanguage } from '../i18n'
import { buzz } from './feel'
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
  pending: [],
  deletedIds: [],
}

const PROFILE_KEYS: (keyof AppState)[] = ['holderName', 'holderPhone', 'language', 'reminders']

export type Action =
  | { type: 'set'; patch: Partial<AppState> }
  | { type: 'loadExamples' }
  | { type: 'removeExamples' }
  | { type: 'addGroup'; group: Group }
  | { type: 'deleteGroup'; id: string }
  | { type: 'deleteAll' }
  | { type: 'restore'; state: AppState }
  | { type: 'updateGroup'; id: string; update: (g: Group) => Group; log?: { kind: ChangeKind; text: string } }
  /** Signed in: give old groups server ids and queue everything real for upload */
  | { type: 'signedIn'; email: string; userId: string }
  | { type: 'signedOut' }
  /** These groups reached the server; clear them from the queue unless changed since */
  | { type: 'pushed'; groups: Group[]; deleted: string[]; profile: boolean }
  /** Fresh copies from the server */
  | { type: 'pulled'; groups: Group[]; profile?: Partial<AppState> }

/**
 * Every change to a real group goes through here, so the queue of changes to
 * send is worked out in one place, including undo.
 */
export function reducer(state: AppState, action: Action): AppState {
  const next = apply(state, action)
  if (action.type === 'signedIn' || action.type === 'signedOut' || action.type === 'pushed' || action.type === 'pulled' || action.type === 'deleteAll')
    return next
  if (next === state) return next
  let { pending, deletedIds } = next
  if (next.groups !== state.groups) {
    const before = new Map(state.groups.map((g) => [g.id, g]))
    const after = new Set(next.groups.map((g) => g.id))
    const changed = next.groups.filter((g) => !g.example && before.get(g.id) !== g).map((g) => g.id)
    const gone = state.groups.filter((g) => !g.example && !after.has(g.id)).map((g) => g.id)
    if (changed.length || gone.length) {
      pending = [...new Set([...pending.filter((id) => !gone.includes(id)), ...changed])]
      deletedIds = [...new Set([...deletedIds.filter((id) => !changed.includes(id)), ...gone])]
    }
  }
  const profileDirty = next.profileDirty || PROFILE_KEYS.some((k) => next[k] !== state[k])
  return { ...next, pending, deletedIds, profileDirty }
}

function apply(state: AppState, action: Action): AppState {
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
      // Undo puts records back but never the sign-in or the send queue from before
      return {
        ...action.state,
        signedIn: state.signedIn,
        userId: state.userId,
        email: state.email,
        pending: state.pending,
        deletedIds: state.deletedIds,
        profileDirty: state.profileDirty,
        lastSync: state.lastSync,
      }
    case 'signedIn': {
      const switched = state.userId !== undefined && state.userId !== action.userId
      const groups = state.groups.map((g) => (g.example ? g : withUuids(g)))
      const seenTurn = Object.fromEntries(
        Object.entries(state.seenTurn).map(([id, t]) => [groups[state.groups.findIndex((g) => g.id === id)]?.id ?? id, t]),
      )
      return {
        ...state,
        signedIn: true,
        onboarded: true,
        email: action.email,
        userId: action.userId,
        groups,
        seenTurn,
        pending: groups.filter((g) => !g.example).map((g) => g.id),
        deletedIds: switched ? [] : state.deletedIds,
        profileDirty: true,
      }
    }
    case 'signedOut':
      return { ...state, signedIn: false, userId: undefined, pending: [], deletedIds: [], profileDirty: false }
    case 'pushed': {
      const sent = new Map(action.groups.map((g) => [g.id, g]))
      const now = new Map(state.groups.map((g) => [g.id, g]))
      return {
        ...state,
        pending: state.pending.filter((id) => !sent.has(id) || sent.get(id) !== now.get(id)),
        deletedIds: state.deletedIds.filter((id) => !action.deleted.includes(id)),
        profileDirty: action.profile ? false : state.profileDirty,
        lastSync: new Date().toISOString(),
      }
    }
    case 'pulled': {
      // Keep anything still waiting to be sent from this phone, and the examples.
      const waiting = new Set([...state.pending, ...state.deletedIds])
      const server = new Map(action.groups.map((g) => [g.id, g]))
      const kept = state.groups.filter((g) => g.example || waiting.has(g.id))
      const keptIds = new Set(kept.map((g) => g.id))
      const fresh = action.groups.filter((g) => !keptIds.has(g.id) && !state.deletedIds.includes(g.id))
      const groups = [...kept.filter((g) => !g.example), ...fresh, ...kept.filter((g) => g.example)].map((g) => {
        const local = state.groups.find((x) => x.id === g.id)
        // Same content: keep the local object so screens don't redraw for nothing
        return local && !waiting.has(g.id) && JSON.stringify(local) === JSON.stringify(server.get(g.id)) ? local : g
      })
      groups.sort((a, b) => Number(!!a.example) - Number(!!b.example) || b.createdAt.localeCompare(a.createdAt))
      return { ...state, ...(state.profileDirty ? {} : action.profile), groups, lastSync: new Date().toISOString() }
    }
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
  /** New for each toast, so the countdown bar starts again */
  id: number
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
  /** Whether records are saved on the server: off (not signed in), saving, saved, or waiting for signal */
  sync: 'off' | 'saving' | 'saved' | 'waiting'
  /** Send and fetch now */
  syncNow: () => void
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  // Screens read the language through t(); set it before they render
  setLanguage(state.language)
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

  // Keep the list the service worker uses for collection-day notifications up to date
  useEffect(() => {
    void writeUpcoming(state)
  }, [state])

  // Text size is a phone setting: scales every font through --text-scale
  useEffect(() => {
    const size = state.textSize ?? 'normal'
    if (size === 'normal') delete document.documentElement.dataset.text
    else document.documentElement.dataset.text = size
  }, [state.textSize])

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

  const show = useCallback((t: Omit<Toast, 'id'>) => {
    setToast({ ...t, id: Date.now() })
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

  const { status: sync, syncNow } = useSync(state, stateRef, dispatch, online)

  // Signed in by tapping the link in the email
  useEffect(() => {
    linkSignIn.then((r) => {
      if (r === 'failed') show({ text: 'That link has expired. Try again from Account.' })
      else if (r && 'halfway' in r) show({ text: 'Link accepted. Now tap the link in your other email too.', icon: 'check' })
      else if (r && r.emailChanged) {
        dispatch({ type: 'set', patch: { email: r.email } })
        show({ text: `Email changed to ${r.email}`, icon: 'check' })
      } else if (r && !r.admin) {
        dispatch({ type: 'signedIn', email: r.email, userId: r.userId })
        show({ text: 'Signed in. Your records will be saved.', icon: 'check' })
      }
    })
  }, [show])

  const dismissToast = useCallback(() => setToast(null), [])

  const undo = useCallback(() => {
    setToast((t) => {
      if (t?.undo) dispatch({ type: 'restore', state: t.undo })
      return null
    })
    buzz('undo')
  }, [])

  const value = useMemo(
    () => ({ state, dispatch, toast, notify, change, dismissToast, undo, online, sync, syncNow }),
    [state, toast, notify, change, dismissToast, undo, online, sync, syncNow],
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
