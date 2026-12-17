/**
 * A short buzz so the holder feels a tap went through, even without looking.
 * Phones that can't vibrate (and iPhones) just ignore it.
 */
const patterns = {
  paid: 25,
  undo: [15, 60, 15],
  payout: [30, 80, 60],
} satisfies Record<string, number | number[]>

export function buzz(kind: keyof typeof patterns) {
  try {
    navigator.vibrate?.(patterns[kind])
  } catch {
    // Some browsers throw when vibration is blocked: nothing to do
  }
}

/** True when the phone asks for less motion */
export function lessMotion() {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
}
