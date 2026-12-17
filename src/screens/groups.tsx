import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock,
  CloudOff,
  Crown,
  EllipsisVertical,
  House,
  Info,
  Search,
  SquarePlus,
  User,
  Users,
  X,
} from 'lucide-react'
import { Button, Screen, Sheet } from '../components/ui'
import { useStore } from '../data/store'
import { whoOwes } from './owing'
import { t as tr } from '../i18n'
import './owing.css'
import { askForNotifications, notificationsSupported } from '../data/phoneReminders'
import {
  currentTurn,
  greeting,
  isPaid,
  money,
  periodLabel,
  shortMonthYear,
  today,
  totalOwed,
  roundDebts,
  turnDate,
  turnTotals,
} from '../data/format'
import type { Group } from '../data/types'
import { canInstall, install } from '../data/install'
import './groups.css'

/** Groups with this many or more switch from big cards to compact rows (40) */
const MANY = 4

function badgeFor(g: Group) {
  const turn = currentTurn(g)
  const t = turnTotals(g, turn)
  const due = turnDate(g, turn).toDateString() === today().toDateString()
  if (t.notPaidCount === 0) return { kind: 'paid' as const, text: 'All paid' }
  if (due) return { kind: 'today' as const, text: 'Today' }
  return { kind: 'owes' as const, text: `${t.notPaidCount} owe` }
}

export function Badge({ kind, text }: { kind: 'paid' | 'today' | 'owes'; text: string }) {
  const Icon = kind === 'paid' ? Check : kind === 'today' ? Clock : CircleAlert
  return (
    <span className={`badge badge-${kind === 'today' ? 'today' : kind}`}>
      <Icon size={16} strokeWidth={2.5} aria-hidden />
      {text}
    </span>
  )
}

/** Next collection date for sorting */
function nextCollection(g: Group): number {
  return turnDate(g, currentTurn(g)).getTime()
}

/** 03 Your groups, 03b No groups yet, 35 Collection reminder, 40 Many groups, 42 Completed */
export function YourGroups() {
  const { state, dispatch, notify } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'completed' ? 'completed' : 'active'
  const [filter, setFilter] = useState<'all' | 'attention' | 'today'>('all')
  const [tipOpen, setTipOpen] = useState<boolean>(Boolean(location.state?.showHomeScreenTip) && !state.seenHomeScreenTip)

  const [canAsk, setCanAsk] = useState(() => notificationsSupported() && Notification.permission === 'default')
  const active = state.groups.filter((g) => !g.completedAt)
  const owingList = whoOwes(state)
  // Once real money is recorded, losing the phone would cost the holder something
  const realPayments = state.groups.some((g) => !g.example && Object.keys(g.payments).length > 0)
  const completed = state.groups.filter((g) => g.completedAt)
  const many = active.length >= MANY
  const showTabs = completed.length > 0 || many

  function closeTip() {
    setTipOpen(false)
    dispatch({ type: 'set', patch: { seenHomeScreenTip: true } })
  }

  const header = (
    <div className="groups-head">
      <div>
        <p className="muted">{tr(greeting())}</p>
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
            <p className="muted groups-empty-text">Start a group to keep track of who has paid and whose turn it is.</p>
          </div>
          <div className="spacer" />
          <div className="stack">
            <Button onClick={() => navigate('/groups/new')}>{tr('+ New group')}</Button>
            <Button variant="secondary" onClick={() => dispatch({ type: 'loadExamples' })}>
              Try with example groups
            </Button>
          </div>
        </div>
        {tipOpen && <HomeScreenTip onClose={closeTip} />}
      </Screen>
    )
  }

  // 35 Collection reminder: a group collecting today or tomorrow with people still owing
  const reminder = state.reminders
    ? active
        .map((g) => {
          const turn = currentTurn(g)
          const nextTurn = turn + 1 <= g.members.length ? turn + 1 : 0
          const tomorrow = new Date(today())
          tomorrow.setDate(tomorrow.getDate() + 1)
          const isToday = turnDate(g, turn).toDateString() === today().toDateString() && !g.payouts[turn]
          const isTomorrow = nextTurn > 0 && turnDate(g, nextTurn).toDateString() === tomorrow.toDateString()
          const owingNow = g.members.filter((m) => !isPaid(g, turn, m))
          return { g, when: isToday ? 'today' : isTomorrow ? 'tomorrow' : '', count: owingNow.length, sum: totalOwed(g, turn) }
        })
        .find((r) => r.when && r.count > 0)
    : undefined

  const filtered = active
    .filter((g) => {
      if (filter === 'all') return true
      const b = badgeFor(g)
      return filter === 'today' ? b.kind === 'today' : b.kind !== 'paid'
    })
    .sort((a, b) => nextCollection(a) - nextCollection(b))
  const attention = active.filter((g) => badgeFor(g).kind !== 'paid').length
  const todayCount = active.filter((g) => badgeFor(g).kind === 'today').length

  return (
    <Screen footer={<Button onClick={() => navigate('/groups/new')}>{tr('+ New group')}</Button>}>
      <div className="groups">
        {header}

        {state.groups.some((g) => g.example) && (
          <div className="save-banner">
            <BookOpen size={20} strokeWidth={2} aria-hidden className="save-banner-icon" />
            <div className="save-banner-text">
              <strong>Example groups</strong>
              <span className="muted">For practice. They’re never saved to your account.</span>
            </div>
            <Button variant="small" onClick={() => dispatch({ type: 'removeExamples' })}>
              Remove
            </Button>
          </div>
        )}

        {!state.signedIn && !reminder && (
          <div className="save-banner">
            <CloudOff size={20} strokeWidth={2} aria-hidden className="save-banner-icon" />
            <div className="save-banner-text">
              <strong>{tr('On this phone only')}</strong>
              <span className="muted">
                {realPayments
                  ? 'If this phone is lost, these records go with it. Sign in, or save a backup file from Account.'
                  : 'Sign in so you don’t lose them'}
              </span>
            </div>
            <Button variant="small" onClick={() => navigate('/sign-in')}>
              {tr('Sign in')}
            </Button>
          </div>
        )}

        {reminder && (
          <div className="reminder-banner">
            <p className="reminder-title">
              <Bell size={20} strokeWidth={2.25} aria-hidden /> {tr('Collection is {when}', { when: tr(reminder.when) })}
            </p>
            <p className="muted">
              {reminder.g.name} · {reminder.count} {reminder.count === 1 ? 'person still owes' : 'people still owe'} {money(reminder.sum)}
            </p>
            <Button onClick={() => navigate(`/groups/${reminder.g.id}/remind`)}>
              <Bell size={20} strokeWidth={2.25} aria-hidden /> {tr('Remind them now')}
            </Button>
            {canAsk && (
              <button
                type="button"
                className="row-link row-link-left"
                onClick={async () => {
                  const r = await askForNotifications()
                  setCanAsk(false)
                  notify(r === 'granted' ? 'You’ll get collection reminders on your phone' : 'Reminders will show here when you open Ajo Book')
                }}
              >
                Get these reminders on your phone
              </button>
            )}
          </div>
        )}

        {owingList.length > 0 && tab === 'active' && (
          <button type="button" className="owing-link" onClick={() => navigate('/owing')}>
            <CircleAlert size={22} strokeWidth={2.25} aria-hidden className="tone-red" />
            <span className="owing-link-text">
              <strong>{tr('Who owes')}</strong>
              <span className="muted">
                {tr(owingList.length === 1 ? '{amount} from 1 person across your groups' : '{amount} from {n} people across your groups', {
                  amount: money(owingList.reduce((s, o) => s + o.amount, 0)),
                  n: owingList.length,
                })}
              </span>
            </span>
            <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
          </button>
        )}

        {showTabs && (
          <>
            <button type="button" className="search-box" onClick={() => navigate('/search')}>
              <Search size={22} strokeWidth={2.25} aria-hidden />
              <span className="muted">Search groups or people</span>
            </button>
            <div className="tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'active'}
                className={`tab ${tab === 'active' ? 'is-on' : ''}`}
                onClick={() => setParams({}, { replace: true })}
              >
                Active · {active.length}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'completed'}
                className={`tab ${tab === 'completed' ? 'is-on' : ''}`}
                onClick={() => setParams({ tab: 'completed' }, { replace: true })}
              >
                Completed · {completed.length}
              </button>
            </div>
          </>
        )}

        {tab === 'completed' ? (
          <>
            <div className="notice notice-green">
              <span className="notice-icon">
                <Info size={20} strokeWidth={2.25} aria-hidden />
              </span>
              <span>A group moves here by itself when its last turn is paid out. Records stay safe and searchable.</span>
            </div>
            {completed.length === 0 ? (
              <p className="muted">No completed groups yet.</p>
            ) : (
              <ul className="group-rows">
                {completed.map((g) => {
                  const debts = roundDebts(g)
                  const owed = debts.reduce((s, d) => s + d.amount, 0)
                  const owingPeople = debts.length
                  const paidOut = Object.values(g.payouts).reduce((s, p) => s + p.amount, 0)
                  return (
                    <li key={g.id}>
                      <button type="button" className="group-row" onClick={() => navigate(`/groups/${g.id}`)}>
                        <span className="group-row-text">
                          <span className="display group-row-name">{g.name}</span>
                          <span className="muted">
                            {shortMonthYear(turnDate(g, g.members.length))} · {money(paidOut)} paid
                          </span>
                        </span>
                        {owed > 0 ? <Badge kind="owes" text={`${owingPeople} owes`} /> : <Badge kind="paid" text="Settled" />}
                        <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        ) : many ? (
          <>
            <div className="filter-scroll" role="group" aria-label="Show">
              <button type="button" className={`filter ${filter === 'all' ? 'is-on' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                All
              </button>
              <button type="button" className={`filter ${filter === 'attention' ? 'is-on' : ''}`} aria-pressed={filter === 'attention'} onClick={() => setFilter('attention')}>
                <CircleAlert size={18} strokeWidth={2.25} aria-hidden className={filter === 'attention' ? '' : 'tone-red'} /> Needs attention {attention}
              </button>
              <button type="button" className={`filter ${filter === 'today' ? 'is-on' : ''}`} aria-pressed={filter === 'today'} onClick={() => setFilter('today')}>
                <Clock size={18} strokeWidth={2.25} aria-hidden /> Collecting today {todayCount}
              </button>
            </div>
            <div className="rows-head">
              <strong className="muted">{filtered.length} active groups</strong>
              <span className="sort-label">
                Next collection <ChevronDown size={18} strokeWidth={2.25} aria-hidden />
              </span>
            </div>
            <ul className="group-rows">
              {filtered.map((g) => {
                const b = badgeFor(g)
                return (
                  <li key={g.id}>
                    <button type="button" className="group-row" onClick={() => navigate(`/groups/${g.id}`)}>
                      <span className="group-row-text">
                        <span className="display group-row-name">{g.name}</span>
                        <span className="muted">
                          {money(g.amount)} {g.frequency} · {g.members.length} people
                        </span>
                      </span>
                      <Badge kind={b.kind} text={b.text} />
                      <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <>
            <h2 className="display section-title">{tr('Your groups')}</h2>
            {active.length === 0 && <p className="muted">No active groups. Start a new one below.</p>}
            {active.map((g) => (
              <GroupCard key={g.id} group={g} onOpen={() => navigate(`/groups/${g.id}`)} />
            ))}
          </>
        )}
      </div>
      {tipOpen && <HomeScreenTip onClose={closeTip} />}
    </Screen>
  )
}

function GroupCard({ group: g, onOpen }: { group: Group; onOpen: () => void }) {
  const turn = currentTurn(g)
  const t = turnTotals(g, turn)
  const pct = t.pot ? Math.min(100, (t.collected / t.pot) * 100) : 0
  return (
    <button type="button" className="group-card" onClick={onOpen}>
      <span className="display group-card-name">{g.name}</span>
      <span className="muted">
        {money(g.amount)} {g.frequency} · {g.members.length} people
      </span>
      <span className="muted">
        {periodLabel(g.frequency)} {turn} of {g.members.length}
      </span>
      <span className="amount-line">
        <strong className="amount-big">{money(t.collected)}</strong>
        <span className="muted">of {money(t.pot)}</span>
      </span>
      <span className="progress" role="img" aria-label={`${money(t.collected)} of ${money(t.pot)} collected`}>
        {pct > 0 && <span className="progress-fill" style={{ width: `${pct}%` }} />}
      </span>
      <Counts paid={t.paidCount} notPaid={t.notPaidCount} />
      {t.collector && (
        <span className="turn-chip">
          <Crown size={18} strokeWidth={2} aria-hidden />
          Turn: {t.collector.name}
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
          {notPaid === 0 ? tr('Everyone has paid') : tr('{n} paid', { n: paid })}
        </span>
      )}
      {notPaid > 0 && (
        <span className="count count-owes">
          <CircleAlert size={18} strokeWidth={2.25} aria-hidden />
          {tr('{n} not paid yet', { n: notPaid })}
        </span>
      )}
    </span>
  )
}

/** 41 Search: groups and people */
export function SearchPage() {
  const { state } = useStore()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()

  const people = needle
    ? state.groups.flatMap((g) =>
        g.members
          .map((m, i) => ({ g, m, n: i + 1 }))
          .filter(({ m }) => m.name.toLowerCase().includes(needle)),
      )
    : []
  const groups = needle ? state.groups.filter((g) => g.name.toLowerCase().includes(needle)) : []

  function mark(text: string) {
    const i = text.toLowerCase().indexOf(needle)
    if (i < 0 || !needle) return text
    return (
      <>
        {text.slice(0, i)}
        <span className="hit">{text.slice(i, i + needle.length)}</span>
        {text.slice(i + needle.length)}
      </>
    )
  }

  return (
    <div className="screen">
      <main className="screen-body page">
        <div className="search-bar">
          <div className="search-input">
            <Search size={22} strokeWidth={2.25} aria-hidden />
            <input autoFocus aria-label="Search groups or people" placeholder="Search groups or people" value={q} onChange={(e) => setQ(e.target.value)} />
            {q && (
              <button type="button" className="icon-btn" aria-label="Clear" onClick={() => setQ('')}>
                <X size={22} strokeWidth={2.25} />
              </button>
            )}
          </div>
          <button type="button" className="bar-link" onClick={() => navigate('/groups')}>
            Cancel
          </button>
        </div>
        {needle && (
          <>
            <h2 className="results-label">People · {people.length}</h2>
            {people.length > 0 && (
              <ul className="group-rows">
                {people.map(({ g, m, n }) => {
                  const turn = currentTurn(g)
                  const owesNow = !isPaid(g, turn, m) && !g.completedAt
                  return (
                    <li key={`${g.id}-${m.id}`}>
                      <button type="button" className="group-row" onClick={() => navigate(`/groups/${g.id}/people/${m.id}`)}>
                        <User size={22} strokeWidth={2} aria-hidden className="link-row-icon" />
                        <span className="group-row-text">
                          <strong>{mark(m.name)}</strong>
                          <span className="muted">
                            {g.name} · turn {n}
                          </span>
                        </span>
                        {owesNow ? <Badge kind="owes" text="Owes" /> : <Badge kind="paid" text="Paid" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <h2 className="results-label">Groups · {groups.length}</h2>
            {groups.length > 0 && (
              <ul className="group-rows">
                {groups.map((g) => {
                  const b = badgeFor(g)
                  return (
                    <li key={g.id}>
                      <button type="button" className="group-row" onClick={() => navigate(`/groups/${g.id}`)}>
                        <Users size={22} strokeWidth={2} aria-hidden className="link-row-icon" />
                        <span className="group-row-text">
                          <strong className="display group-row-name">{mark(g.name)}</strong>
                          <span className="muted">
                            {money(g.amount)} {g.frequency} · {g.members.length} people
                          </span>
                        </span>
                        {g.completedAt ? <Badge kind="paid" text="Completed" /> : <Badge kind={b.kind} text={b.text} />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
        <p className="muted" style={{ lineHeight: 1.45 }}>
          Search finds names in every group, active or completed.
        </p>
      </main>
    </div>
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
      <Button
        onClick={async () => {
          if (canInstall()) await install()
          onClose()
        }}
      >
        {canInstall() ? 'Add to home screen' : 'Got it'}
      </Button>
      <Button variant="secondary" onClick={onClose}>
        Not now
      </Button>
    </Sheet>
  )
}
