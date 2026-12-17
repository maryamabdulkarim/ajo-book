import { currentTurn, dateInput, isPaid, payers, today, totalOwed, turnDate } from './format'
import type { AppState } from './types'

/**
 * Collection-day notifications without a server.
 * The app writes the coming collections into the browser cache; the service worker
 * (public/reminders-sw.js) reads them when Android wakes it for a periodic sync and
 * shows "Balogun Ajo collects tomorrow". This only works for the installed app on
 * Android Chrome, and the phone decides how often it wakes. Notifications that always
 * arrive need web push from a server.
 */
export const REMINDER_CACHE = 'ajo-reminders'
export const REMINDER_URL = './__ajo-reminders.json'
const TAG = 'ajo-collection-reminders'

export interface Upcoming {
  groupId: string
  name: string
  /** YYYY-MM-DD of the collection */
  day: string
  owingCount: number
  owed: number
}

export function upcomingCollections(state: AppState, from = today()): Upcoming[] {
  const out: Upcoming[] = []
  for (const g of state.groups) {
    if (g.example || g.completedAt) continue
    const turn = currentTurn(g, from)
    for (const t of [turn, turn + 1]) {
      if (t > g.members.length || g.payouts[t]) continue
      const d = turnDate(g, t)
      if (d < from) continue
      const owing = payers(g, t).filter((m) => !isPaid(g, t, m))
      out.push({ groupId: g.id, name: g.name, day: dateInput(d), owingCount: owing.length, owed: totalOwed(g, t) })
    }
  }
  return out
}

export function notificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator
}

/** Ask once, from a tap on the reminders switch */
export async function askForNotifications(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported'
  const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission
  if (p !== 'granted') return 'denied'
  await registerPeriodicCheck()
  return 'granted'
}

async function registerPeriodicCheck() {
  try {
    const reg = await navigator.serviceWorker.ready
    const periodic = (reg as ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }).periodicSync
    await periodic?.register(TAG, { minInterval: 12 * 60 * 60 * 1000 })
  } catch {
    // Not installed, or the browser doesn't allow it: the in-app banner still works
  }
}

/** Keep the service worker's copy of upcoming collections fresh */
export async function writeUpcoming(state: AppState): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    const cache = await caches.open(REMINDER_CACHE)
    const list = state.reminders ? upcomingCollections(state) : []
    await cache.put(REMINDER_URL, new Response(JSON.stringify({ holder: state.holderName, list }), { headers: { 'Content-Type': 'application/json' } }))
  } catch {
    // Storage full or blocked: nothing to do
  }
}
