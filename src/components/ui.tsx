import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import './ui.css'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'small'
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

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; id: string }

export function Field({ label, id, ...rest }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input id={id} className="field-input" {...rest} />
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
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="sheet-layer" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-dim" aria-label="Close" onClick={onClose} />
      <div className="sheet">
        <div className="sheet-handle" aria-hidden />
        <div className="sheet-header">
          <h2 className="display sheet-title">{title}</h2>
          <TextButton className="sheet-close" onClick={onClose}>
            Close <X size={20} strokeWidth={2.25} aria-hidden />
          </TextButton>
        </div>
        {children}
      </div>
    </div>
  )
}
