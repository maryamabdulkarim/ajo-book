import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { supabase } from './backend'
import { fromServer, toServer, type ServerGroup } from './sync'
import type { Action } from './store'
import type { AppState, Language } from './types'

const EVERY_MS = 60_000
const AFTER_CHANGE_MS = 1_500

/**
 * Keeps this phone and the server in step. Changes wait in a queue on the phone
 * (kept with the records, so they survive closing the app) and are sent when
 * there is signal. The newest save of a group wins; change history is only added to.
 */
export function useSync(state: AppState, stateRef: RefObject<AppState>, dispatch: (a: Action) => void, online: boolean) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const running = useRef(false)
  const again = useRef(false)

  const run = useCallback(async () => {
    if (!supabase || !stateRef.current.signedIn || !navigator.onLine) return
    if (running.current) {
      again.current = true
      return
    }
    running.current = true
    setBusy(true)
    try {
      do {
        again.current = false
        await once(stateRef.current, dispatch)
      } while (again.current)
      setFailed(false)
    } catch (e) {
      console.warn('Ajo Book sync', e)
      setFailed(true)
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [stateRef, dispatch])

  // Soon after each change
  const queued = state.pending.length + state.deletedIds.length + (state.profileDirty ? 1 : 0)
  useEffect(() => {
    if (!queued || !state.signedIn) return
    const t = window.setTimeout(run, AFTER_CHANGE_MS)
    return () => window.clearTimeout(t)
  }, [queued, state.pending, state.deletedIds, state.signedIn, run])

  // On sign-in, when signal comes back, when the app comes to the front, and every minute
  useEffect(() => {
    if (!state.signedIn) return
    run()
    const onFront = () => document.visibilityState === 'visible' && run()
    document.addEventListener('visibilitychange', onFront)
    const t = window.setInterval(() => document.visibilityState === 'visible' && run(), EVERY_MS)
    return () => {
      document.removeEventListener('visibilitychange', onFront)
      window.clearInterval(t)
    }
  }, [state.signedIn, online, run])

  const status: 'off' | 'saving' | 'saved' | 'waiting' = !supabase || !state.signedIn
    ? 'off'
    : !online || failed
      ? queued
        ? 'waiting'
        : 'saved'
      : busy || queued
        ? 'saving'
        : 'saved'

  return { status, syncNow: run }
}

async function once(s: AppState, dispatch: (a: Action) => void) {
  const db = supabase!
  const { data: session } = await db.auth.getSession()
  const uid = session.session?.user.id
  if (!uid || (s.userId && uid !== s.userId)) {
    // Signed in before there was a server, or the sign-in ran out: ask again.
    // Records stay on the phone and are all sent after the next sign-in.
    dispatch({ type: 'signedOut' })
    return
  }

  // 1. Send this phone's changes
  const groups = s.groups.filter((g) => s.pending.includes(g.id) && !g.example)
  for (const g of groups) {
    const { error } = await db.rpc('sync_save_group', { g: toServer(g) })
    if (error) throw error
  }
  const deleted = [...s.deletedIds]
  if (deleted.length) {
    const { error } = await db.from('groups').delete().in('id', deleted)
    if (error) throw error
  }
  if (s.profileDirty) {
    const { error } = await db
      .from('holders')
      .update({ name: s.holderName, phone: s.holderPhone ?? null, language: s.language, reminders: s.reminders, last_seen: new Date().toISOString() })
      .eq('id', uid)
    if (error) throw error
  } else {
    await db.from('holders').update({ last_seen: new Date().toISOString() }).eq('id', uid)
  }
  dispatch({ type: 'pushed', groups, deleted, profile: !!s.profileDirty })

  // 2. Fetch the server's copy, which may have changes from another phone
  const [mine, me] = await Promise.all([
    db.rpc('sync_my_groups'),
    db.from('holders').select('name, phone, language, reminders').eq('id', uid).single(),
  ])
  if (mine.error) throw mine.error
  const profile: Partial<AppState> = {}
  if (me.data) {
    if (me.data.name) profile.holderName = me.data.name
    profile.holderPhone = me.data.phone ?? undefined
    profile.language = me.data.language as Language
    profile.reminders = me.data.reminders
  }
  dispatch({ type: 'pulled', groups: (mine.data as ServerGroup[]).map(fromServer), profile })
}
