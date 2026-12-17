import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * The Ajo Book server (Supabase). Both values are public and ship in the app.
 * Without them the app still works, with records on this phone only.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ajo-book:auth' },
      })
    : null

export const hasBackend = supabase !== null

/**
 * The admin area keeps its own sign-in, apart from the holder app's, so an admin
 * signing in on a phone that also keeps groups never mixes the two accounts.
 */
let admin: SupabaseClient | null = null
export function adminClient(): SupabaseClient | null {
  if (!url || !key) return null
  admin ??= createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'ajo-book:admin-auth' },
  })
  return admin
}

/**
 * Until a custom email sender is set up, Supabase sends its standard email with a
 * sign-in link instead of a code. Tapping it opens the app with the session in
 * the address (#access_token=…). Pick that up before the router sees it.
 * Links asked for on the admin page come back with ?admin=1 and sign in there.
 */
export type LinkResult =
  | { email: string; userId: string; admin: boolean; emailChanged: boolean }
  | { halfway: true }
  | 'failed'
  | null

export const linkSignIn: Promise<LinkResult> = (() => {
  if (typeof window === 'undefined' || !supabase) return Promise.resolve(null)
  const hash = window.location.hash.slice(1)
  // Changing email: the first of two links (old and new address) only says "now tap the other one"
  if (/(^|&)message=/.test(hash) && !/access_token=/.test(hash)) {
    window.history.replaceState(null, '', `${window.location.pathname}#/account`)
    return Promise.resolve({ halfway: true as const })
  }
  if (!/(^|&)(access_token|error_code)=/.test(hash)) return Promise.resolve(null)
  const p = new URLSearchParams(hash)
  const emailChanged = p.get('type') === 'email_change'
  const access = p.get('access_token')
  const refresh = p.get('refresh_token')
  const admin = new URLSearchParams(window.location.search).has('admin')
  window.history.replaceState(null, '', `${window.location.pathname}#${admin ? '/admin/overview' : '/groups'}`)
  if (!access || !refresh) return Promise.resolve('failed' as const)
  const client = admin ? adminClient()! : supabase
  return client.auth.setSession({ access_token: access, refresh_token: refresh }).then(({ data, error }) =>
    error || !data.user ? ('failed' as const) : { email: data.user.email ?? '', userId: data.user.id, admin, emailChanged },
  )
})()

/** Where the sign-in link in the email should open */
export function linkBack(admin: boolean): string {
  return `${window.location.origin}${window.location.pathname}${admin ? '?admin=1' : ''}`
}

export type SendResult = { ok: true } | { ok: false; reason: 'offline' | 'too_soon' | 'failed'; message?: string }

/** Email a 6-digit sign-in code. New emails get an account on first sign-in. */
export async function sendCode(email: string, client = supabase, createUser = true): Promise<SendResult> {
  if (!client) return { ok: true }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: false, reason: 'offline' }
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: createUser, emailRedirectTo: linkBack(client !== supabase) },
  })
  if (!error) return { ok: true }
  if (error.status === 429 || /seconds|rate/i.test(error.message)) return { ok: false, reason: 'too_soon', message: error.message }
  return { ok: false, reason: 'failed', message: error.message }
}

export type VerifyResult = { ok: true; userId: string } | { ok: false; reason: 'wrong' | 'expired' | 'offline' | 'failed' }

export async function verifyCode(email: string, code: string, client = supabase): Promise<VerifyResult> {
  if (!client) return { ok: true, userId: '' }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: false, reason: 'offline' }
  const { data, error } = await client.auth.verifyOtp({ email, token: code, type: 'email' })
  if (!error && data.user) return { ok: true, userId: data.user.id }
  const msg = error?.message ?? ''
  if (/expired/i.test(msg)) return { ok: false, reason: 'expired' }
  if (/invalid|token/i.test(msg)) return { ok: false, reason: 'wrong' }
  return { ok: false, reason: 'failed' }
}

/**
 * Change the sign-in email. Supabase emails a link to confirm it (to the old address too,
 * when "secure email change" is on). The email only changes once the links are tapped.
 */
export async function changeEmail(email: string): Promise<SendResult & { taken?: boolean }> {
  if (!supabase) return { ok: true }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: false, reason: 'offline' }
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: linkBack(false) })
  if (!error) return { ok: true }
  if (error.code === 'email_exists' || /already/i.test(error.message)) return { ok: false, reason: 'failed', taken: true }
  if (error.status === 429 || /seconds|rate/i.test(error.message)) return { ok: false, reason: 'too_soon', message: error.message }
  return { ok: false, reason: 'failed', message: error.message }
}

/** The email the server has now (it changes once an email-change link is tapped) */
export async function currentEmail(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user.email ?? null
}

export async function signOut() {
  await supabase?.auth.signOut({ scope: 'local' })
}

