import { useEffect, useRef, useState } from 'react'
import { Check, CloudOff, RefreshCw } from 'lucide-react'
import { useStore } from '../data/store'
import { lessMotion } from '../data/feel'
import { money } from '../data/format'
import { t as tr } from '../i18n'

/** Money that counts up to its new value when it changes (straight to it when the phone asks for less motion) */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    const start = from.current
    from.current = value
    if (start === value || lessMotion()) {
      setShown(value)
      return
    }
    const t0 = performance.now()
    const ms = 600
    let frame = 0
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      const eased = 1 - Math.pow(1 - k, 3)
      setShown(Math.round(start + (value - start) * eased))
      if (k < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <span className={className}>
      {/* Screen readers hear the real amount once, not every step */}
      <span aria-hidden>{money(shown)}</span>
      <span className="sr-only">{money(value)}</span>
    </span>
  )
}

/** One quiet line that says the records are safe: on this phone, saving, or saved online */
export function SavedLine() {
  const { sync, online } = useStore()
  const [Icon, text, tone] =
    sync === 'saving'
      ? [RefreshCw, tr('Saving…'), 'is-saving']
      : sync === 'waiting' || (sync !== 'off' && !online)
        ? [CloudOff, tr('Saved on this phone. Will save online when you have signal'), 'is-waiting']
        : sync === 'saved'
          ? [Check, tr('Saved'), '']
          : [Check, tr('Saved on this phone'), '']
  return (
    <p className={`saved-line ${tone}`} role="status">
      <Icon size={18} strokeWidth={2.5} aria-hidden />
      <span>{text}</span>
    </p>
  )
}
