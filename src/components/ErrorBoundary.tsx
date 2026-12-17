import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RotateCw, ShieldCheck } from 'lucide-react'

/**
 * If a screen breaks, show a calm page instead of a blank one.
 * Records live in this phone's storage, so reloading never loses them.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Ajo Book screen error', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="screen crash">
        <main className="screen-body crash-body">
          <span className="crash-icon" aria-hidden>
            <ShieldCheck size={40} strokeWidth={2} />
          </span>
          <h1 className="display crash-title">Something went wrong</h1>
          <p className="crash-safe">Your records are safe on this phone. Nothing was lost.</p>
          <p className="muted">Tap Reload to carry on where you were.</p>
          <button type="button" className="btn btn-primary crash-btn" onClick={() => window.location.reload()}>
            <RotateCw size={22} strokeWidth={2.5} aria-hidden />
            Reload
          </button>
          <button
            type="button"
            className="btn btn-secondary crash-btn"
            onClick={() => {
              window.location.hash = '#/groups'
              window.location.reload()
            }}
          >
            Go to your groups
          </button>
        </main>
      </div>
    )
  }
}
