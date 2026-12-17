import { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { AppMark } from '../components/ui'
import { MarketScene } from '../components/MarketScene'
import { useStore } from '../data/store'
import { Welcome } from './onboarding'
import { Intro } from './intro'
import './splash.css'

type Kind = 'first' | 'slow' | 'offline' | 'returning'

const SEEN_KEY = 'ajo-book:splash-seen'
const SPLASH_MS = 1400

/** 00D / 00E / 00F / 00I: the opening screen with the market scene */
export function SplashScreen({ kind, onDone }: { kind: Kind; onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, kind === 'offline' ? 2200 : SPLASH_MS)
    return () => window.clearTimeout(t)
  }, [kind, onDone])

  return (
    <button type="button" className="splash" onClick={onDone} aria-label="Open Ajo Book">
      <div className="splash-middle">
        <AppMark size={96} />
        <h1 className="display splash-title">Ajo Book</h1>
        {kind === 'slow' && (
          <>
            <div className="splash-dots" aria-hidden>
              <span />
              <span />
              <span />
            </div>
            <p className="splash-line" role="status">
              Opening your records…
            </p>
          </>
        )}
        {kind === 'offline' && (
          <div className="splash-offline" role="status">
            <WifiOff size={24} aria-hidden />
            <strong>You’re offline</strong>
            <p className="splash-line">Your records are saved on this phone.</p>
          </div>
        )}
      </div>
      <MarketScene className="splash-scene" />
    </button>
  )
}

/** The app's front door: a short splash once per visit, then Welcome or Your groups */
export function Start() {
  const { state, online } = useStore()
  const navigate = useNavigate()
  const seen = sessionStorage.getItem(SEEN_KEY) === '1'
  const next = state.onboarded ? '/groups' : state.seenIntro ? '/welcome' : '/intro'

  if (seen) return state.onboarded ? <Navigate to="/groups" replace /> : state.seenIntro ? <Welcome /> : <Intro />

  const kind: Kind = !online ? 'offline' : state.onboarded ? 'returning' : 'first'
  return (
    <SplashScreen
      kind={kind}
      onDone={() => {
        sessionStorage.setItem(SEEN_KEY, '1')
        navigate(next, { replace: true })
      }}
    />
  )
}

/** /splash/:kind lets each splash state be opened on its own for review */
export function SplashPreview() {
  const { kind = 'first' } = useParams()
  const navigate = useNavigate()
  const { state } = useStore()
  const k = (['first', 'slow', 'offline', 'returning'].includes(kind) ? kind : 'first') as Kind
  const next = k === 'returning' || (k === 'offline' && state.onboarded) ? '/groups' : state.seenIntro ? '/welcome' : '/intro'
  return <SplashScreen kind={k} onDone={() => navigate(next, { replace: true })} />
}
