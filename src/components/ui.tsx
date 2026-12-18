import { useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { ArrowLeft, Check, ChevronDown, ChevronRight, X } from 'lucide-react'
import './ui.css'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'small' | 'small-outline'
}

/** Button/Primary, Button/Secondary and Button/Primary small from Figma. Always 56px tall. */
export function Button({ variant = 'primary', className = '', ...rest }: ButtonProps) {
  return <button type="button" className={`btn btn-${variant} ${className}`} {...rest} />
}

/** Text link with a 48px tap area (Privacy, Close, Change) */
export function TextButton({ className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`text-btn ${className}`} {...rest} />
}

export function BackButton({ onClick, label = 'Back' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="back-btn" onClick={onClick}>
      <ArrowLeft size={20} strokeWidth={2.25} aria-hidden />
      <span>{label}</span>
    </button>
  )
}

/** The "a." app mark: indigo tile, paper "a", marigold turn dot */
export function AppMark({ size = 72 }: { size?: number }) {
  return (
    <div className="app-mark" style={{ width: size, height: size, borderRadius: size * 0.264 }} aria-hidden>
      <span className="app-mark-a" style={{ fontSize: size * 0.806 }}>
        a
      </span>
      <span
        className="app-mark-dot"
        style={{ width: size * 0.18, height: size * 0.18, left: size * 0.6875, top: size * 0.604 }}
      />
    </div>
  )
}

/** Fourteen marigold dots, the notebook-stitch divider */
export function DottedDivider() {
  return (
    <div className="dotted-divider" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  )
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  id: string
  error?: string
  hint?: string
  quiet?: boolean
}

/** Labelled input. "quiet" uses the softer border used for filled-in fields in Figma. */
export function Field({ label, id, error, hint, quiet, className = '', ...rest }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        className={`field-input ${quiet ? 'is-quiet' : ''} ${error ? 'has-error' : ''} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...rest}
      />
      {error && (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="muted field-hint">
          {hint}
        </p>
      )}
    </div>
  )
}

/** Full-height phone screen with an optional pinned footer */
export function Screen({
  children,
  footer,
  className = '',
}: {
  children: ReactNode
  footer?: ReactNode
  className?: string
}) {
  return (
    <div className={`screen ${footer ? 'has-footer' : ''} ${className}`}>
      <main className="screen-body">{children}</main>
      {footer && <footer className="screen-footer">{footer}</footer>}
    </div>
  )
}

/** Bottom sheet over a dimmed background. Tapping the dim closes it. */
export function Sheet({
  title,
  onClose,
  onBack,
  children,
}: {
  title?: string
  onClose: () => void
  onBack?: () => void
  children: ReactNode
}) {
  return (
    <div className="sheet-layer" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-dim" aria-label="Close" onClick={onClose} />
      <div className="sheet">
        <div className="sheet-handle" aria-hidden />
        {title && (
          <div className="sheet-header">
            <h2 className="display sheet-title">{title}</h2>
            <div className="sheet-header-actions">
              {onBack && <BackButton onClick={onBack} />}
              <TextButton className="sheet-close" onClick={onClose}>
                Close <X size={20} strokeWidth={2.25} aria-hidden />
              </TextButton>
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

/** Centred "are you sure" card for steps that can't be undone */
export function Dialog({
  icon,
  title,
  children,
  confirm,
  cancel,
  onConfirm,
  onCancel,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  confirm: string
  cancel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div className="dialog-layer" role="alertdialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-dim" aria-label={cancel} onClick={onCancel} />
      <div className="dialog">
        <div className="dialog-icon" aria-hidden>
          {icon}
        </div>
        <h2 className="display dialog-title">{title}</h2>
        <p className="muted dialog-text">{children}</p>
        <Button className="btn-danger" onClick={onConfirm}>
          {confirm}
        </Button>
        <Button variant="secondary" onClick={onCancel} autoFocus>
          {cancel}
        </Button>
      </div>
    </div>
  )
}

/** Simple top bar: Back on the left, a title beside it, an optional action on the right */
export function TopBar({ title, onBack, action }: { title?: string; onBack: () => void; action?: ReactNode }) {
  return (
    <div className="top-bar">
      <BackButton onClick={onBack} />
      {title && <h1 className="display top-bar-title">{title}</h1>}
      {action && <div className="top-bar-action">{action}</div>}
    </div>
  )
}

/** Two or three side-by-side choices (Cash / Transfer, Yes / No, Daily / Weekly / Monthly) */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  small,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
  small?: boolean
}) {
  return (
    <div className={`segmented ${small ? 'is-small' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            className={`seg ${on ? 'is-on' : ''}`}
            onClick={() => onChange(o.value)}
          >
            {on && !small && <Check size={18} strokeWidth={2.75} aria-hidden />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`toggle ${on ? 'is-on' : ''}`}
      onClick={() => onChange(!on)}
    >
      <span className="toggle-knob" />
    </button>
  )
}

/** Boxed message: red for money owed or errors, green for good news, cream for tips */
export function Notice({
  tone,
  icon,
  title,
  children,
}: {
  tone: 'red' | 'green' | 'cream' | 'turn'
  icon?: ReactNode
  title?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={`notice notice-${tone}`}>
      {icon && <span className="notice-icon">{icon}</span>}
      <div className="notice-body">
        {title && <strong className="notice-title">{title}</strong>}
        {children && <div>{children}</div>}
      </div>
    </div>
  )
}

/** White rounded card holding rows */
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>
}

/** "Label ......... value" row inside a Card */
export function InfoRow({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: 'green' | 'red' }) {
  return (
    <div className="info-row">
      <span className="muted">{label}</span>
      <strong className={tone ? `tone-${tone}` : ''}>{value}</strong>
    </div>
  )
}

/** Tappable row with an icon, a title, a line of help and a chevron */
export function LinkRow({
  icon,
  title,
  sub,
  onClick,
  tone,
}: {
  icon?: ReactNode
  title: ReactNode
  sub?: ReactNode
  onClick: () => void
  tone?: 'indigo'
}) {
  return (
    <button type="button" className={`link-row ${tone === 'indigo' ? 'is-indigo' : ''}`} onClick={onClick}>
      {icon && <span className="link-row-icon">{icon}</span>}
      <span className="link-row-text">
        <strong>{title}</strong>
        {sub && <span className="muted">{sub}</span>}
      </span>
      <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
    </button>
  )
}

/** Radio card list (Download records, What members can see, Language) */
export function RadioList<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled,
}: {
  options: { value: T; title: ReactNode; sub?: ReactNode; badge?: ReactNode }[]
  value: T
  onChange: (v: T) => void
  label: string
  disabled?: boolean
}) {
  return (
    <div className={`radio-list ${disabled ? 'is-disabled' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            className={`radio-row ${on ? 'is-on' : ''}`}
            onClick={() => onChange(o.value)}
          >
            <span className="radio-dot" aria-hidden />
            <span className="radio-text">
              <strong>{o.title}</strong>
              {o.sub && <span className="muted">{o.sub}</span>}
            </span>
            {o.badge}
          </button>
        )
      })}
    </div>
  )
}

/** Big amount input with a ₦ prefix */
export function MoneyField({
  id,
  label,
  value,
  onChange,
  big,
  error,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  big?: boolean
  error?: string
}) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className={`money-input ${big ? 'is-big' : ''} ${error ? 'has-error' : ''}`}>
        <span aria-hidden>₦</span>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '')
            onChange(digits ? Number(digits).toLocaleString('en-NG') : '')
          }}
          aria-invalid={Boolean(error)}
        />
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function toNumber(s: string): number {
  return Number(s.replace(/\D/g, '')) || 0
}

/** A closed section for things done rarely: a big labelled row that opens in place */
export function Disclosure({
  title,
  sub,
  icon,
  defaultOpen = false,
  children,
}: {
  title: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`disclosure ${open ? 'is-open' : ''}`}>
      <button type="button" className="disclosure-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon && <span className="link-row-icon">{icon}</span>}
        <span className="link-row-text">
          <strong>{title}</strong>
          {sub && !open && <span className="muted">{sub}</span>}
        </span>
        <span className="disclosure-word">
          {open ? 'Close' : 'Open'}
          <ChevronDown size={22} strokeWidth={2.25} aria-hidden className="disclosure-chev" />
        </span>
      </button>
      {open && <div className="disclosure-body">{children}</div>}
    </section>
  )
}

/** A row inside a Disclosure or the "Something changed" sheet: one rare thing, said plainly */
export function ChoiceRow({ icon, title, sub, onClick, tone }: { icon?: ReactNode; title: ReactNode; sub?: ReactNode; onClick: () => void; tone?: 'red' }) {
  return (
    <button type="button" className={`link-row choice-row ${tone === 'red' ? 'is-red' : ''}`} onClick={onClick}>
      {icon && <span className="link-row-icon">{icon}</span>}
      <span className="link-row-text">
        <strong>{title}</strong>
        {sub && <span className="muted">{sub}</span>}
      </span>
      <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
    </button>
  )
}
