import { ArrowLeftRight, CalendarDays, Check, Copy, Save, Undo2 } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useStore } from '../data/store'

const icons = {
  check: Check,
  swap: ArrowLeftRight,
  copy: Copy,
  undo: Undo2,
  saved: Save,
  calendar: CalendarDays,
}

/** One-line feedback above the bottom buttons (Figma "Feedback messages"). Stays 10 seconds. */
export function ToastHost() {
  const { toast, undo } = useStore()
  const { pathname } = useLocation()
  if (!toast) return null
  const Icon = icons[toast.icon ?? 'check']
  // Screens with a pinned footer need the toast above it
  const hasFooter = /^\/groups(\/[^/]+)?$/.test(pathname) && pathname !== '/groups/new'
  return (
    <div className={`toast ${hasFooter ? '' : 'is-low'}`} role="status" aria-live="polite">
      <span className="toast-icon">
        <Icon size={18} strokeWidth={2.5} aria-hidden />
      </span>
      <span className="toast-text">{toast.text}</span>
      {toast.undo && (
        <button type="button" className="toast-undo" onClick={undo}>
          <Undo2 size={18} strokeWidth={2.5} aria-hidden />
          Undo
        </button>
      )}
      <span className="toast-bar" key={toast.id} aria-hidden />
    </div>
  )
}
