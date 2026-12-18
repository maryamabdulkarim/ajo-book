import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CircleAlert, Clock, KeyRound, Link2, Smartphone } from 'lucide-react'
import { AppMark, BackButton, Button, DottedDivider, Field, Notice, Screen, TextButton } from '../components/ui'
import { useStore } from '../data/store'
import { hasBackend, sendCode, verifyCode } from '../data/backend'
import './onboarding.css'

/** 01 Welcome */
export function Welcome() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState(state.holderName)
  const [showHint, setShowHint] = useState(false)

  function onContinue(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setShowHint(true)
      return
    }
    // Sign in waits: Home offers it once there are records worth saving
    dispatch({ type: 'set', patch: { holderName: name.trim(), onboarded: true } })
    navigate('/groups')
  }

  function onTryExamples() {
    if (name.trim()) dispatch({ type: 'set', patch: { holderName: name.trim() } })
    dispatch({ type: 'loadExamples' })
    navigate('/groups')
  }

  return (
    <Screen>
      <form className="onboard" onSubmit={onContinue} noValidate>
        <div className="onboard-top" style={{ paddingTop: 36 }}>
          <AppMark size={72} />
          <h1 className="display onboard-brand">Ajo Book</h1>
          <p className="onboard-lede">
            Keep track of your ajo: who has paid, whose turn, and reminders, all in one place.
          </p>
          <DottedDivider />
        </div>
        <Field
          id="holder-name"
          label="What should we call you?"
          placeholder="e.g. Mama Kemi"
          autoComplete="nickname"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setShowHint(false)
          }}
          aria-describedby={showHint ? 'name-hint' : undefined}
        />
        {showHint && (
          <p id="name-hint" className="onboard-hint" role="alert">
            Write your name first, or try the example groups.
          </p>
        )}
        <div className="spacer" />
        <div className="stack onboard-actions">
          <Button type="submit">Continue</Button>
          <Button variant="secondary" onClick={onTryExamples}>
            Try with example groups
          </Button>
          <TextButton onClick={() => navigate('/privacy')}>Privacy</TextButton>
        </div>
      </form>
    </Screen>
  )
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** 02 Sign in */
export function SignIn() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState(state.email ?? '')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function onSend(e: FormEvent) {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!EMAIL_RE.test(clean)) {
      setError('Check the email. It should look like you@example.com')
      return
    }
    setSending(true)
    const r = await sendCode(clean)
    setSending(false)
    if (!r.ok) {
      setError(sendProblem(r.reason))
      return
    }
    navigate('/sign-in/code', { state: { email: clean, sentAt: Date.now() } })
  }

  function onSkip() {
    dispatch({ type: 'set', patch: { onboarded: true } })
    navigate('/groups')
  }

  const who = state.holderName ? `, ${state.holderName}` : ''

  return (
    <Screen>
      <form className="onboard" onSubmit={onSend} noValidate>
        <div className="onboard-bar">
          <BackButton onClick={() => navigate(-1)} />
        </div>
        <div className="onboard-top signin-top">
          <AppMark size={56} />
          <h1 className="display onboard-title">Keep your records safe</h1>
          <p className="onboard-lede">Sign in with your email{who}. It's free.</p>
        </div>
        <ul className="signin-why" aria-label="What signing in does">
          <li>
            <Smartphone size={22} strokeWidth={2} aria-hidden />
            <span>If this phone is lost or spoilt, your groups come back on a new one.</span>
          </li>
          <li>
            <Link2 size={22} strokeWidth={2} aria-hidden />
            <span>Members' links keep showing who has paid.</span>
          </li>
          <li>
            <KeyRound size={22} strokeWidth={2} aria-hidden />
            <span>No password. We only use your email to send you a code.</span>
          </li>
        </ul>
        <Field
          id="email"
          label="Your email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError('')
          }}
          aria-describedby={error ? 'email-error' : undefined}
        />
        {error && (
          <p id="email-error" className="onboard-hint" role="alert">
            {error}
          </p>
        )}
        <div className="spacer" />
        <div className="stack onboard-actions">
          <Button type="submit" disabled={sending}>
            {sending ? 'Sending…' : 'Send code'}
          </Button>
          <Button variant="secondary" onClick={onSkip}>
            Skip for now
          </Button>
          <TextButton onClick={() => navigate('/privacy')}>Privacy</TextButton>
        </div>
      </form>
    </Screen>
  )
}

function sendProblem(reason: 'offline' | 'too_soon' | 'failed'): string {
  if (reason === 'offline') return "No signal. Connect to the internet to get a code. Your records are safe on this phone."
  if (reason === 'too_soon') return 'A code was sent a moment ago. Wait a minute, then try again.'
  return "We couldn't send the code just now. Try again in a few minutes."
}

const CODE_LENGTH = 6
const RESEND_SECONDS = 60
const CODE_MINUTES = 10

/** 02b Enter code, with 28 Wrong code and 29 Code expired */
export function EnterCode() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const email: string = location.state?.email ?? ''
  const [sentAt, setSentAt] = useState<number>(location.state?.sentAt ?? Date.now())
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS)
  const [problem, setProblem] = useState<'' | 'wrong' | 'expired'>('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (!email) navigate('/sign-in', { replace: true })
  }, [email, navigate])

  useEffect(() => {
    if (secondsLeft <= 0) return
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [secondsLeft])

  const complete = digits.every((d) => d !== '')
  const activeIndex = digits.findIndex((d) => d === '')

  function setDigit(i: number, value: string) {
    setProblem((p) => (p === 'wrong' ? '' : p))
    const clean = value.replace(/\D/g, '')
    if (clean.length > 1) {
      // Pasted or autofilled the whole code
      const next = clean.slice(0, CODE_LENGTH).split('')
      setDigits(Array.from({ length: CODE_LENGTH }, (_, k) => next[k] ?? ''))
      inputs.current[Math.min(next.length, CODE_LENGTH - 1)]?.focus()
      return
    }
    const next = [...digits]
    next[i] = clean
    setDigits(next)
    if (clean && i < CODE_LENGTH - 1) inputs.current[i + 1]?.focus()
  }

  function onKeyDown(i: number, key: string) {
    if (key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus()
  }

  async function resend() {
    setNote('')
    const r = await sendCode(email)
    if (!r.ok) return setNote(sendProblem(r.reason))
    setSentAt(Date.now())
    setSecondsLeft(RESEND_SECONDS)
    setDigits(Array(CODE_LENGTH).fill(''))
    setProblem('')
    inputs.current[0]?.focus()
  }

  async function onConfirm(e: FormEvent) {
    e.preventDefault()
    if (problem === 'expired') return resend()
    if (!complete || busy) return
    setNote('')
    if (!hasBackend) {
      // Example mode (no server set up): codes last 10 minutes and 000000 stands in for a wrong code
      if (Date.now() - sentAt > CODE_MINUTES * 60_000) {
        setProblem('expired')
        setDigits(Array(CODE_LENGTH).fill(''))
        return
      }
      if (digits.join('') === '000000') return setProblem('wrong')
    }
    setBusy(true)
    const r = await verifyCode(email, digits.join(''))
    setBusy(false)
    if (!r.ok) {
      if (r.reason === 'wrong') return setProblem('wrong')
      if (r.reason === 'expired') {
        setProblem('expired')
        setDigits(Array(CODE_LENGTH).fill(''))
        return
      }
      return setNote(r.reason === 'offline' ? 'No signal. Connect to the internet, then press Confirm again.' : "We couldn't check the code just now. Try again in a minute.")
    }
    dispatch({ type: 'signedIn', email, userId: r.userId })
    navigate('/groups', { state: { showHomeScreenTip: !state.seenHomeScreenTip } })
  }

  const mins = Math.floor(secondsLeft / 60)
  const secs = String(secondsLeft % 60).padStart(2, '0')

  return (
    <Screen>
      <form className="onboard" onSubmit={onConfirm} noValidate>
        <div className="onboard-bar">
          <BackButton onClick={() => navigate('/sign-in')} />
        </div>
        <div className="onboard-top">
          <AppMark size={64} />
          <h1 className="display onboard-title">Enter the code</h1>
          <p className="onboard-lede">
            We sent a 6-digit code to {email}. If the email has a Sign in link instead, tap it on this phone.
          </p>
        </div>
        <fieldset className="code-boxes">
          <legend className="visually-hidden">6-digit code</legend>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el
              }}
              className={`code-box display ${i === (activeIndex === -1 ? -2 : activeIndex) && !problem ? 'is-active' : ''} ${problem === 'wrong' ? 'is-wrong' : ''}`}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ${i + 1}`}
              aria-invalid={problem === 'wrong'}
              maxLength={i === 0 ? CODE_LENGTH : 1}
              value={d}
              autoFocus={i === 0}
              disabled={problem === 'expired'}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e.key)}
            />
          ))}
        </fieldset>
        {problem === 'wrong' && (
          <Notice tone="red" icon={<CircleAlert size={20} strokeWidth={2.25} aria-hidden />} title="That code is not right">
            Check the 6 numbers in your email and try again.
          </Notice>
        )}
        {problem === 'expired' && (
          <Notice tone="red" icon={<Clock size={20} strokeWidth={2.25} aria-hidden />} title="This code has expired">
            Codes work for 10 minutes. We can send you a new one.
          </Notice>
        )}
        {note && (
          <p className="onboard-hint" role="alert">
            {note}
          </p>
        )}
        {problem !== 'expired' && (
          <p className="onboard-resend">
            <span>Didn't get it?</span>{' '}
            {secondsLeft > 0 && problem !== 'wrong' ? (
              <strong>
                Resend in {mins}:{secs}
              </strong>
            ) : (
              <TextButton className="resend-btn" onClick={resend}>
                Resend code
              </TextButton>
            )}
          </p>
        )}
        <div className="spacer" />
        <div className="stack onboard-actions">
          <Button type="submit" disabled={busy || (problem !== 'expired' && !complete)}>
            {problem === 'expired' ? 'Send a new code' : busy ? 'Checking…' : 'Confirm'}
          </Button>
          <Button variant="secondary" onClick={() => navigate('/sign-in')}>
            Use a different email
          </Button>
        </div>
      </form>
    </Screen>
  )
}
