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

export type SendResult = { ok: true } | { ok: false; reason: 'offline' | 'too_soon' | 'failed'; message?: string }

/** Email a 6-digit sign-in code. New emails get an account on first sign-in. */
export async function sendCode(email: string, client = supabase, createUser = true): Promise<SendResult> {
  if (!client) return { ok: true }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { ok: false, reason: 'offline' }
  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: createUser } })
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

export async function signOut() {
  await supabase?.auth.signOut({ scope: 'local' })
}

