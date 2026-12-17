/**
 * Chrome on Android fires `beforeinstallprompt` when the app can be installed.
 * We keep it so the "Add to home screen" button can open Chrome's own prompt.
 * Where it never fires (iPhone, some browsers), the written steps still help.
 */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let saved: InstallPrompt | null = null

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    saved = e as InstallPrompt
  })
  window.addEventListener('appinstalled', () => {
    saved = null
  })
}

export function canInstall(): boolean {
  return saved !== null
}

/** Opens Chrome's install prompt. Returns true if the holder accepted. */
export async function install(): Promise<boolean> {
  if (!saved) return false
  const p = saved
  saved = null
  await p.prompt()
  const { outcome } = await p.userChoice
  return outcome === 'accepted'
}
