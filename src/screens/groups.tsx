import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { BookOpen, Check, CircleAlert, CloudOff, Crown, EllipsisVertical, House, SquarePlus, User } from 'lucide-react'
import { Button, Screen, Sheet } from '../components/ui'
import { useStore } from '../data/store'
import { groupTotals, greeting, money, periodLabel } from '../data/format'
import type { Group } from '../data/types'
import './groups.css'

/** 03 Your groups, and 03b No groups yet when the list is empty */
export function YourGroups() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [tipOpen, setTipOpen] = useState<boolean>(
    Boolean(location.state?.showHomeScreenTip) && !state.seenHomeScreenTip,
  )

  function closeTip() {
    setTipOpen(false)
    dispatch({ type: 'dismissHomeScreenTip' })
  }

  const header = (
    <div className="groups-head">
      <div>
        <p className="muted">{greeting()}</p>
        <h1 className="display groups-name">{state.holderName || 'Welcome'}</h1>
      </div>
      {state.groups.length > 0 && (
        <button type="button" className="pill-btn" onClick={() => navigate('/account')}>
          <User size={20} strokeWidth={2.25} aria-hidden />
          Account
        </button>
      )}
    </div>
  )

  if (state.groups.length === 0) {
    return (
      <Screen>
        <div className="groups-empty-wrap">
          {header}
          <div className="spacer" />
          <div className="groups-empty">
            <div className="groups-empty-icon">
              <BookOpen size={44} strokeWidth={2} aria-hidden />
            </div>
            <h2 className="display groups-empty-title">No groups yet</h2>
            <p className="muted groups-empty-text">
              Start a group to keep track of who has paid and whose turn it is.
            </p>
          </div>
          <div className="spacer" />
          <div className="stack">
            <Button onClick={() => navigate('/groups/new')}>+ New group</Button>
            <Button variant="secondary" onClick={() => dispatch({ type: 'loadExamples' })}>
              Try with example groups
            </Button>
          </div>
        </div>
        {tipOpen && <HomeScreenTip onClose={closeTip} />}
      </Screen>
    )
  }

  return (
    <Screen footer={<Button onClick={() => navigate('/groups/new')}>+ New group</Button>}>
      <div className="groups">
        {header}
        {!state.signedIn && (
          <div className="save-banner">
            <CloudOff size={20} strokeWidth={2} aria-hidden className="save-banner-icon" />
            <div className="save-banner-text">
              <strong>On this phone only</strong>
              <span className="muted">Sign in so you don’t lose them</span>
            </div>
            <Button variant="small" onClick={() => navigate('/sign-in')}>
              Sign in
            </Button>
          </div>
        )}
        <h2 className="display section-title">Your groups</h2>
        {state.groups.map((g) => (
          <GroupCard key={g.id} group={g} onOpen={() => navigate(`/groups/${g.id}`)} />
        ))}
      </div>
      {tipOpen && <HomeScreenTip onClose={closeTip} />}
    </Screen>
  )
}

function GroupCard({ group: g, onOpen }: { group: Group; onOpen: () => void }) {
  const t = groupTotals(g)
  const pct = t.pot ? Math.min(100, (t.collected / t.pot) * 100) : 0
  return (
    <button type="button" className="group-card" onClick={onOpen}>
      <span className="display group-card-name">{g.name}</span>
      <span className="muted">
        {money(g.amount)} {g.frequency} · {g.members.length} people
      </span>
      <span className="muted">
        {periodLabel(g.frequency)} {g.round} of {g.members.length}
      </span>
      <span className="amount-line">
        <strong className="amount-big">{money(t.collected)}</strong>
        <span className="muted">of {money(t.pot)}</span>
      </span>
      <span
        className="progress"
        role="img"
        aria-label={`${money(t.collected)} of ${money(t.pot)} collected`}
      >
        {pct > 0 && <span className="progress-fill" style={{ width: `${pct}%` }} />}
      </span>
      <Counts paid={t.paidCount} notPaid={t.notPaidCount} />
      {t.turn && (
        <span className="turn-chip">
          <Crown size={18} strokeWidth={2} aria-hidden />
          Turn: {t.turn.name}
        </span>
      )}
    </button>
  )
}

/** "3 paid · 2 not paid yet", with an icon and a word for each so colour is never alone */
export function Counts({ paid, notPaid }: { paid: number; notPaid: number }) {
  return (
    <span className="counts">
      {paid > 0 && (
        <span className="count count-paid">
          <Check size={18} strokeWidth={2.5} aria-hidden />
          {paid} paid
        </span>
      )}
      {notPaid > 0 && (
        <span className="count count-owes">
          <CircleAlert size={18} strokeWidth={2.25} aria-hidden />
          {notPaid} not paid yet
        </span>
      )}
      {notPaid === 0 && paid > 0 && <span className="count count-paid">Everyone has paid</span>}
    </span>
  )
}

/** 31 Add to home screen */
function HomeScreenTip({ onClose }: { onClose: () => void }) {
  const steps = [
    { text: 'Tap the menu ⋮ at the top of Chrome', Icon: EllipsisVertical },
    { text: 'Choose “Add to Home screen”', Icon: SquarePlus },
    { text: 'Tap “Add”. Look for the Ajo Book icon', Icon: House },
  ]
  return (
    <Sheet title="Add to home screen" onClose={onClose}>
      <p className="muted" style={{ lineHeight: 1.45 }}>
        Add it to your home screen so it opens like an app, even with weak network.
      </p>
      <ol className="steps">
        {steps.map(({ text, Icon }, i) => (
          <li key={i} className="step">
            <span className="display step-num">{i + 1}</span>
            <span className="step-text">{text}</span>
            <Icon size={24} strokeWidth={2} aria-hidden className="step-icon" />
          </li>
        ))}
      </ol>
      <Button onClick={onClose}>Add to home screen</Button>
      <Button variant="secondary" onClick={onClose}>
        Not now
      </Button>
    </Sheet>
  )
}
