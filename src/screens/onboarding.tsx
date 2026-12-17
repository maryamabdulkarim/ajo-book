import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { AppMark, BackButton, Button, DottedDivider, Field, Screen, TextButton } from '../components/ui'
import { useStore } from '../data/store'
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
    dispatch({ type: 'setName', name })
    navigate('/sign-in')
  }

  function onTryExamples() {
    if (name.trim()) dispatch({ type: 'setName', name })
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

  function onSend(e: FormEvent) {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) {
      setError('Check the email. It should look like you@example.com')
      return
    }
    navigate('/sign-in/code', { state: { email: email.trim() } })
  }

  function onSkip() {
    dispatch({ type: 'finishOnboarding' })
    navigate('/groups')
  }

  const who = state.holderName ? `, ${state.holderName}` : ''

  return (
    <Screen>
      <form className="onboard" onSubmit={onSend} noValidate>
        <div className="onboard-bar">
          <BackButton onClick={() => navigate(-1)} />
        </div>
        <div className="onboard-top">
          <AppMark size={64} />
          <h1 className="display onboard-title">Sign in to save your records</h1>
          <p className="onboard-lede">
            Your records will be saved safely, so you won't lose them if you change phones{who}.
          </p>
          <DottedDivider />
        </div>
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
        <p className="onboard-reassure">
          <Lock size={18} strokeWidth={2} aria-hidden />
          <span>We only use your email to send you a sign-in code.</span>
        </p>
        <div className="spacer" />
        <div className="stack onboard-actions">
          <Button type="submit">Send code</Button>
          <Button variant="secondary" onClick={onSkip}>
            Skip for now
          </Button>
          <TextButton onClick={() => navigate('/privacy')}>Privacy</TextButton>
        </div>
      </form>
    </Screen>
  )
}

const CODE_LENGTH = 6
const RESEND_SECONDS = 60

/** 02b Enter code */
export function EnterCode() {
  const { dispatch } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const email: string = location.state?.email ?? ''
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(''))
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS)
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

  function onConfirm(e: FormEvent) {
    e.preventDefault()
    if (!complete) return
    // TODO: verify the code with the sign-in service once a backend is chosen
    dispatch({ type: 'signIn', email })
    dispatch({ type: 'finishOnboarding' })
    navigate('/groups', { state: { showHomeScreenTip: true } })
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
          <p className="onboard-lede">We sent a 6-digit code to {email}</p>
        </div>
        <fieldset className="code-boxes">
          <legend className="visually-hidden">6-digit code</legend>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el
              }}
              className={`code-box display ${i === (activeIndex === -1 ? -2 : activeIndex) ? 'is-active' : ''}`}
              inputMode="numeric"
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              aria-label={`Digit ${i + 1}`}
              maxLength={i === 0 ? CODE_LENGTH : 1}
              value={d}
              autoFocus={i === 0}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e.key)}
            />
          ))}
        </fieldset>
        <p className="onboard-resend">
          <span>Didn't get it?</span>{' '}
          {secondsLeft > 0 ? (
            <strong>
              Resend in {mins}:{secs}
            </strong>
          ) : (
            <TextButton className="resend-btn" onClick={() => setSecondsLeft(RESEND_SECONDS)}>
              Resend code
            </TextButton>
          )}
        </p>
        <div className="spacer" />
        <div className="stack onboard-actions">
          <Button type="submit" disabled={!complete}>
            Confirm
          </Button>
          <Button variant="secondary" onClick={() => navigate('/sign-in')}>
            Use a different email
          </Button>
        </div>
      </form>
    </Screen>
  )
}
