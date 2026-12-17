import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Check,
  CircleAlert,
  CircleCheck,
  Crown,
  Eye,
  Lock,
  Settings,
  Share2,
  ShieldCheck,
  Smartphone,
  Undo2,
  Users,
  Wifi,
} from 'lucide-react'
import { AppMark } from '../components/ui'
import { useStore } from '../data/store'
import './landing.css'

const FEATURES: { icon: ReactNode; tint: string; title: string; text: string }[] = [
  { icon: <Check />, tint: 'green', title: 'Mark paid in one tap', text: 'Tap once on collection day. Choose cash or transfer. Undo any mistake.' },
  { icon: <Bell />, tint: 'indigo', title: 'Remind the way they reply', text: 'Call, WhatsApp or SMS for each person, with a polite message ready.' },
  { icon: <Share2 />, tint: 'turn', title: 'Share the list on WhatsApp', text: 'No more retyping the list after every payment. One tap, and the group sees it.' },
  { icon: <ArrowLeftRight />, tint: 'indigo', title: 'Swap turns without confusion', text: 'See the new order before you confirm. Everyone’s dates update.' },
  { icon: <Crown />, tint: 'turn', title: 'Know whose turn it is', text: 'The pot, who collects, and who is next, always on the first screen.' },
  { icon: <Undo2 />, tint: 'green', title: 'Fix mistakes easily', text: 'No scary pop-ups. Undo is always one tap away.' },
]

const STEPS = [
  { title: 'Add your group', text: 'Name, amount, how often, and everyone in turn order. Phone numbers are optional.' },
  { title: 'Tick payments', text: 'On collection day, tap “Mark paid” as money comes in. Remind anyone who is late.' },
  { title: 'Pay out and move on', text: 'Pay this turn’s person. Ajo Book shows who is next and what is still owed.' },
]

const TRUST = [
  { icon: <ShieldCheck />, title: 'Ajo Book never holds your money', text: 'Money moves between your members the way it always has. The app only keeps the record.' },
  { icon: <Eye />, title: 'Records stay yours', text: 'Saved on your phone. Sign in only if you want a backup on another phone.' },
  { icon: <Users />, title: 'Shaped by real holders', text: 'Designed from 12 interviews with ajo holders and members, and tested with a holder.' },
]

const FAQ = [
  { q: 'Do members need to download anything?', a: 'No. Only the holder uses the app. Members can get a private link that opens in their browser.' },
  { q: 'Does it work with weak network?', a: 'Yes. Once it has opened, you can mark payments without data. It saves and updates when the network comes back.' },
  { q: 'Can Ajo Book see or move our money?', a: 'No. There are no bank details and no wallet. It is a record book, not a bank.' },
  { q: 'What if I make a mistake?', a: 'Every action has Undo, and you can change cash or transfer later from the person’s row.' },
]

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/** Landing page: Desktop 1440 and Mobile 390 from the Figma file */
export function Landing() {
  const navigate = useNavigate()
  const { dispatch } = useStore()
  const start = () => navigate('/welcome')
  const tryExamples = () => {
    dispatch({ type: 'loadExamples' })
    navigate('/groups')
  }

  const ctas = (
    <div className="lp-buttons">
      <button type="button" className="lp-btn lp-btn-primary" onClick={start}>
        Start my group <ArrowRight size={22} aria-hidden />
      </button>
      <button type="button" className="lp-btn lp-btn-secondary" onClick={tryExamples}>
        Try with example groups
      </button>
    </div>
  )

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-row">
          <div className="lp-logo">
            <AppMark size={44} />
            <span className="display">Ajo Book</span>
          </div>
          <nav className="lp-links" aria-label="Page sections">
            <button type="button" onClick={() => scrollTo('how')}>How it works</button>
            <button type="button" onClick={() => scrollTo('members')}>For members</button>
            <button type="button" onClick={() => scrollTo('trust')}>Privacy</button>
            <button type="button" onClick={() => scrollTo('questions')}>Questions</button>
          </nav>
          <button type="button" className="lp-btn lp-btn-primary lp-btn-small" onClick={start}>
            Open the app
          </button>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-wrap lp-hero-row">
          <div className="lp-hero-copy">
            <span className="lp-chip">
              <Crown size={20} aria-hidden /> For people who run ajo and esusu
            </span>
            <h1 className="display lp-h1">Your ajo notebook, now on your phone.</h1>
            <p className="lp-lede">
              Tick who has paid, remind who hasn’t, and share the list on WhatsApp in seconds. The money stays
              with your group. Ajo Book only keeps the record.
            </p>
            {ctas}
            <ul className="lp-reassure">
              <li><Lock size={20} aria-hidden /> No bank details</li>
              <li><Wifi size={20} aria-hidden /> Works with weak signal</li>
              <li><Smartphone size={20} aria-hidden /> Made for any Android phone</li>
            </ul>
          </div>
          <PhoneMockup />
        </div>
      </section>

      <section className="lp-section lp-white">
        <div className="lp-wrap">
          <div className="lp-heading">
            <p className="lp-eyebrow">BUILT FOR THE HOLDER</p>
            <h2 className="display lp-h2">Everything you do with the notebook, without the stress</h2>
          </div>
          <div className="lp-grid">
            {FEATURES.map((f) => (
              <article key={f.title} className="lp-card">
                <span className={`lp-icon lp-icon-${f.tint}`} aria-hidden>{f.icon}</span>
                <h3 className="display">{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section" id="how">
        <div className="lp-wrap">
          <div className="lp-heading">
            <p className="lp-eyebrow">HOW IT WORKS</p>
            <h2 className="display lp-h2">Three steps. No training needed.</h2>
          </div>
          <ol className="lp-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="lp-step-num display" aria-hidden>{i + 1}</span>
                <h3 className="display">{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lp-section lp-indigo" id="members">
        <div className="lp-wrap lp-members-row">
          <div className="lp-members-copy">
            <p className="lp-eyebrow lp-gold">FOR MEMBERS</p>
            <h2 className="display lp-h2">Members check their own status. No more calls to the holder.</h2>
            <p className="lp-lede">
              Share one view-only link with your WhatsApp group. Members see if they’ve paid and when their turn
              is. Only you can change the records.
            </p>
            <ul className="lp-ticks">
              <li><Check size={22} aria-hidden /> View only. No app or sign-up</li>
              <li><Check size={22} aria-hidden /> You choose what they can see</li>
              <li><Check size={22} aria-hidden /> Turn links off any time</li>
            </ul>
          </div>
          <div className="lp-member-card">
            <p className="muted">Hello,</p>
            <p className="display lp-member-name">Iya Bose</p>
            <div className="lp-due">
              <strong>December: not paid yet</strong>
              <span className="display">₦40,000</span>
            </div>
            <div className="lp-turn">
              <Crown size={24} aria-hidden /> <strong>Your turn: February 2027</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section" id="trust">
        <div className="lp-wrap lp-trust">
          {TRUST.map((t) => (
            <article key={t.title} className="lp-card lp-card-white">
              <span className="lp-icon lp-icon-green lp-icon-sm" aria-hidden>{t.icon}</span>
              <h3 className="display lp-h3-sm">{t.title}</h3>
              <p>{t.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="lp-section lp-white" id="questions">
        <div className="lp-wrap">
          <div className="lp-heading">
            <p className="lp-eyebrow">QUESTIONS</p>
            <h2 className="display lp-h2">Things people ask</h2>
          </div>
          <dl className="lp-faq">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="display">{f.q}</dt>
                <dd>{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="lp-section lp-cta-section">
        <div className="lp-wrap">
          <div className="lp-cta">
            <h2 className="display">Start your group tonight. Collect with ease tomorrow.</h2>
            <p>Set up takes about two minutes. Try the example groups first if you like.</p>
            {ctas}
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-row">
          <div className="lp-logo">
            <AppMark size={36} />
            <span className="display">Ajo Book</span>
          </div>
          <div className="lp-footer-links">
            <button type="button" onClick={() => navigate('/privacy')}>Privacy</button>
            <button type="button" onClick={start}>Open the app</button>
            <span>Designed by Maryam Abdulkarim</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

/** The group page, drawn small inside a phone, for the hero */
function PhoneMockup() {
  const rows: { name: string; paid: boolean; turn?: boolean }[] = [
    { name: 'Mama Chinedu', paid: true },
    { name: 'Sisi Blessing', paid: true, turn: true },
    { name: 'Brother Femi', paid: true },
    { name: 'Iya Bose', paid: false },
    { name: 'Baba Segun', paid: false },
  ]
  return (
    <div className="lp-phone" aria-hidden>
      <div className="lp-phone-screen">
        <div className="lp-m-top">
          <span><ArrowLeft size={16} /> Back</span>
          <span><Settings size={16} /> Settings</span>
        </div>
        <p className="display lp-m-title">Balogun Ajo</p>
        <p className="lp-m-muted">Month 2 of 5 · December 2026</p>
        <p className="lp-m-label">Collected</p>
        <p className="lp-m-amount">
          <span className="display">₦120,000</span>
        </p>
        <p className="lp-m-red lp-m-still">Still to collect <strong className="display">₦80,000</strong></p>
        <p className="lp-m-potline">Full pot ₦200,000</p>
        <p className="lp-m-counts">
          <span className="lp-m-green"><CircleCheck size={14} /> 3 paid</span>
          <span className="lp-m-red"><CircleAlert size={14} /> 2 not paid yet</span>
        </p>
        <div className="lp-m-turn">
          <div className="lp-m-turn-row">
            <Crown size={22} />
            <div>
              <span className="lp-m-muted">This month’s turn</span>
              <strong>Sisi Blessing</strong>
              <strong>Full pot ₦200,000</strong>
            </div>
          </div>
          <div className="lp-m-btn lp-m-btn-outline">Pay out early</div>
        </div>
        <div className="lp-m-people">
          <strong className="display">People</strong>
          <span className="lp-m-muted">Ends March 2027</span>
        </div>
        <ul className="lp-m-list">
          {rows.map((r, i) => (
            <li key={r.name}>
              <span className="lp-m-num">{i + 1}</span>
              <div>
                <strong>
                  {r.name} {r.turn && <em className="lp-m-chip">Turn</em>}
                </strong>
                {r.paid ? (
                  <span className="lp-m-green">Paid ₦40,000 · Transfer</span>
                ) : (
                  <span className="lp-m-red">Owes ₦40,000</span>
                )}
              </div>
              {r.paid ? (
                <span className="lp-m-tick"><Check size={14} /></span>
              ) : (
                <span className="lp-m-mark">Mark paid</span>
              )}
            </li>
          ))}
        </ul>
        <div className="lp-m-footer">
          <span className="lp-m-fbtn lp-m-fbtn-primary">Share list</span>
          <span className="lp-m-fbtn">Remind</span>
        </div>
      </div>
    </div>
  )
}
