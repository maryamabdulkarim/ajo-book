/* Ajo Book: collection-day notifications, loaded into the app's service worker.
   The app keeps a list of coming collections in the 'ajo-reminders' cache (see src/data/phoneReminders.ts). */
const AJO_CACHE = 'ajo-reminders'
const AJO_LIST = './__ajo-reminders.json'
const AJO_SHOWN = './__ajo-reminders-shown.json'

function ajoDay(offset) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

async function ajoCheck() {
  const cache = await caches.open(AJO_CACHE)
  const res = await cache.match(AJO_LIST)
  if (!res) return
  const { list = [] } = await res.json()
  const shownRes = await cache.match(AJO_SHOWN)
  const shown = shownRes ? await shownRes.json() : {}
  const today = ajoDay(0)
  const tomorrow = ajoDay(1)
  for (const c of list) {
    const when = c.day === today ? 'today' : c.day === tomorrow ? 'tomorrow' : ''
    if (!when || c.owingCount === 0) continue
    const key = `${c.groupId}:${c.day}:${when}`
    if (shown[key]) continue
    shown[key] = true
    const people = c.owingCount === 1 ? '1 person hasn’t paid yet' : `${c.owingCount} people haven’t paid yet`
    await self.registration.showNotification(`${c.name} collects ${when}`, {
      body: `${people}. Tap to remind them.`,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: key,
      data: { url: `./#/groups/${c.groupId}/remind` },
    })
  }
  await cache.put(AJO_SHOWN, new Response(JSON.stringify(shown)))
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'ajo-collection-reminders') event.waitUntil(ajoCheck())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || './', self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ('focus' in w) {
          w.navigate(url)
          return w.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
