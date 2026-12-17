import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Button, TextButton } from '../components/ui'
import { NotebookArt, SafeArt, TapArt } from '../components/IntroArt'
import { useStore } from '../data/store'
import { lessMotion } from '../data/feel'
import './intro.css'

const pages: { art: ReactNode; title: string; text: string }[] = [
  {
    art: <NotebookArt />,
    title: 'Your ajo notebook, on your phone',
    text: 'Write who paid and whose turn it is, like your notebook. Ajo Book adds it all up for you.',
  },
  {
    art: <TapArt />,
    title: 'Tick who paid in one tap',
    text: 'Then remind the rest by WhatsApp, SMS or a call. No more counting ticks.',
  },
  {
    art: <SafeArt />,
    title: 'Ajo Book never holds your money',
    text: 'It only keeps the record. The money stays with you and your members, as it always has.',
  },
]

/** First open only: three short pages after the splash, then Welcome */
export function Intro() {
  const { dispatch } = useStore()
  const navigate = useNavigate()
  const track = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const last = page === pages.length - 1

  // Swiping moves the track; keep the dots and buttons in step with it
  useEffect(() => {
    const el = track.current
    if (!el) return
    const onScroll = () => setPage(Math.round(el.scrollLeft / el.clientWidth))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  function go(n: number) {
    const el = track.current
    if (!el) return
    el.scrollTo({ left: n * el.clientWidth, behavior: lessMotion() ? 'auto' : 'smooth' })
    setPage(n)
  }

  function finish() {
    dispatch({ type: 'set', patch: { seenIntro: true } })
    navigate('/welcome', { replace: true })
  }

  return (
    <div className="intro">
      <div className="intro-bar">
        <span className="intro-count" aria-live="polite">
          {page + 1} of {pages.length}
        </span>
        <TextButton onClick={finish}>Skip</TextButton>
      </div>
      <div className="intro-track" ref={track}>
        {pages.map((p, i) => (
          <section key={p.title} className={`intro-page ${i === page ? 'is-on' : ''}`} aria-hidden={i !== page} aria-label={`${i + 1} of ${pages.length}`}>
            <div className="intro-art-wrap">{p.art}</div>
            <h1 className="display intro-title">{p.title}</h1>
            <p className="intro-text">{p.text}</p>
          </section>
        ))}
      </div>
      <div className="intro-foot">
        <div className="intro-dots" role="group" aria-label="Pages">
          {pages.map((p, i) => (
            <button
              key={p.title}
              type="button"
              className={`intro-dot ${i === page ? 'is-on' : ''}`}
              aria-label={`Page ${i + 1} of ${pages.length}`}
              aria-current={i === page ? 'step' : undefined}
              onClick={() => go(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <Button onClick={() => (last ? finish() : go(page + 1))}>
          {last ? 'Get started' : 'Next'}
          <ArrowRight size={22} strokeWidth={2.5} aria-hidden />
        </Button>
      </div>
    </div>
  )
}
