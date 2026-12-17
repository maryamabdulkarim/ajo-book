import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, CircleAlert, Crown, MessageCircle, Phone, Plus, Settings, Undo2 } from 'lucide-react'
import { BackButton, Button } from '../components/ui'
import { useGroup, useStore } from '../data/store'
import { groupTotals, money, periodLabel, roundName } from '../data/format'
import type { Group, Member, PayMethod } from '../data/types'
import { Counts } from './groups'
import './group.css'

type Filter = 'all' | 'notPaid' | 'paid'

/** 04 Group page (collection day), with 08 Marked paid and 39 filters */
export function GroupPage() {
  const { id } = useParams()
  const group = useGroup(id)
  const { dispatch } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('all')
  const [justPaid, setJustPaid] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(toastTimer.current), [])

  if (!group) {
    return (
      <div className="screen">
        <main className="screen-body">
          <BackButton onClick={() => navigate('/groups')} />
          <p style={{ marginTop: 24 }}>We couldn't find that group.</p>
        </main>
      </div>
    )
  }

  const g = group
  const t = groupTotals(g)
  const isPaid = (m: Member) => (g.payments[m.id]?.amount ?? 0) >= g.amount

  function markPaid(m: Member) {
    dispatch({ type: 'markPaid', groupId: g.id, memberId: m.id, method: 'Cash' })
    setJustPaid(m.id)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setJustPaid(null), 8000)
  }

  function undo() {
    if (!justPaid) return
    dispatch({ type: 'unmarkPaid', groupId: g.id, memberId: justPaid })
    setJustPaid(null)
  }

  const shown = g.members
    .map((m, i) => ({ m, n: i + 1 }))
    .filter(({ m }) => (filter === 'all' ? true : filter === 'paid' ? isPaid(m) : !isPaid(m)))

  const justPaidMember = g.members.find((m) => m.id === justPaid)
  const lastRound = roundName(g, g.members.length)

  return (
    <div className="screen has-footer">
      <main className="screen-body group">
        <div className="group-bar">
          <BackButton onClick={() => navigate('/groups')} />
          <button type="button" className="bar-link" onClick={() => navigate(`/groups/${g.id}/settings`)}>
            <Settings size={20} strokeWidth={2.25} aria-hidden />
            Settings
          </button>
        </div>

        <h1 className="display group-title">{g.name}</h1>

        <section className="group-summary" aria-label="This round">
          <p className="muted">
            {periodLabel(g.frequency)} {g.round} of {g.members.length} · {roundName(g, g.round)}
          </p>
          <p className="group-amount">
            <span className="display group-amount-big">{money(t.collected)}</span>
            <span className="muted group-amount-of">of {money(t.pot)}</span>
          </p>
          <Counts paid={t.paidCount} notPaid={t.notPaidCount} />
        </section>

        {t.turn && (
          <section className="turn-card" aria-label="Whose turn">
            <div className="turn-card-who">
              <Crown size={28} strokeWidth={2} aria-hidden className="turn-card-crown" />
              <div className="turn-card-text">
                <p className="muted turn-card-label">
                  This {periodLabel(g.frequency).toLowerCase()}'s turn
                </p>
                <p className="display turn-card-name">{t.turn.name}</p>
              </div>
              <div className="turn-card-pot">
                <strong>{money(t.pot)}</strong>
                <span className="muted">full pot</span>
              </div>
            </div>
            <Button onClick={() => navigate(`/groups/${g.id}/pay-out`)}>Pay out to {t.turn.name}</Button>
          </section>
        )}

        <div className="section-head">
          <h2 className="display section-title">People</h2>
          <button type="button" className="tint-btn" onClick={() => navigate(`/groups/${g.id}/add-person`)}>
            <Plus size={18} strokeWidth={2.5} aria-hidden />
            Add person
          </button>
        </div>

        <div className="filters" role="group" aria-label="Show">
          <FilterChip on={filter === 'all'} onClick={() => setFilter('all')}>
            All {g.members.length}
          </FilterChip>
          <FilterChip on={filter === 'notPaid'} onClick={() => setFilter('notPaid')}>
            Not paid {t.notPaidCount}
          </FilterChip>
          <FilterChip on={filter === 'paid'} onClick={() => setFilter('paid')}>
            Paid {t.paidCount}
          </FilterChip>
        </div>

        <ul className="ledger">
          {shown.map(({ m, n }) =>
            isPaid(m) ? (
              <PaidRow
                key={m.id}
                group={g}
                member={m}
                number={n}
                isTurn={m.id === t.turn?.id}
                expanded={m.id === justPaid}
                onMethod={(method) => dispatch({ type: 'setMethod', groupId: g.id, memberId: m.id, method })}
                onOpen={() => navigate(`/groups/${g.id}/people/${m.id}`)}
              />
            ) : (
              <NotPaidRow
                key={m.id}
                member={m}
                number={n}
                isTurn={m.id === t.turn?.id}
                onMarkPaid={() => markPaid(m)}
              />
            ),
          )}
          {shown.length === 0 && (
            <li className="ledger-empty muted">
              {filter === 'paid' ? 'Nobody has paid yet.' : 'Everyone has paid.'}
            </li>
          )}
        </ul>

        <div className="section-head">
          <h2 className="display section-title">Turns</h2>
          <span className="muted">Ends {lastRound}</span>
        </div>
        <ol className="ledger">
          {g.members.map((m, i) => (
            <TurnRow key={m.id} group={g} member={m} round={i + 1} />
          ))}
        </ol>

        <Button variant="secondary" onClick={() => navigate(`/groups/${g.id}/swap`)}>
          Swap turns
        </Button>
      </main>

      {justPaidMember && (
        <div className="toast" role="status">
          <Check size={18} strokeWidth={2.5} aria-hidden className="toast-tick" />
          <span className="toast-text">{justPaidMember.name} is paid</span>
          <button type="button" className="toast-undo" onClick={undo}>
            <Undo2 size={18} strokeWidth={2.5} aria-hidden />
            Undo
          </button>
        </div>
      )}

      <footer className="screen-footer">
        <Button onClick={() => navigate(`/groups/${g.id}/share`)}>Share list</Button>
        <Button variant="secondary" onClick={() => navigate(`/groups/${g.id}/remind`)}>
          Remind people
        </Button>
      </footer>
    </div>
  )
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`filter ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onClick}>
      {on && <Check size={18} strokeWidth={2.5} aria-hidden />}
      {children}
    </button>
  )
}

function TurnBadge() {
  return (
    <span className="turn-badge">
      <Crown size={16} strokeWidth={2} aria-hidden />
      Turn
    </span>
  )
}

function PaidRow({
  group,
  member,
  number,
  isTurn,
  expanded,
  onMethod,
  onOpen,
}: {
  group: Group
  member: Member
  number: number
  isTurn: boolean
  expanded: boolean
  onMethod: (m: PayMethod) => void
  onOpen: () => void
}) {
  const p = group.payments[member.id]
  return (
    <li className={`row row-paid ${expanded ? 'is-fresh' : ''}`}>
      <span className="display row-num">{number}</span>
      <div className="row-info">
        <div className="row-name-line">
          <span className="display row-name">{member.name}</span>
          {isTurn && <TurnBadge />}
        </div>
        <div className="row-status-line">
          <span className="row-status-paid">Paid · {p.method}</span>
          {!expanded && (
            <button type="button" className="row-link" onClick={onOpen}>
              Change
            </button>
          )}
        </div>
        {expanded && (
          <>
            <div className="paid-by" role="group" aria-label="Paid by">
              <span className="muted">Paid by</span>
              {(['Cash', 'Transfer'] as PayMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`method ${p.method === m ? 'is-on' : ''}`}
                  aria-pressed={p.method === m}
                  onClick={() => onMethod(m)}
                >
                  {p.method === m && <Check size={18} strokeWidth={2.5} aria-hidden />}
                  {m}
                </button>
              ))}
            </div>
            <button type="button" className="row-link row-link-left" onClick={onOpen}>
              Paid only part? Enter amount
            </button>
          </>
        )}
      </div>
      <span className="paid-tick" aria-hidden>
        <Check size={18} strokeWidth={3} />
      </span>
    </li>
  )
}

function NotPaidRow({
  member,
  number,
  isTurn,
  onMarkPaid,
}: {
  member: Member
  number: number
  isTurn: boolean
  onMarkPaid: () => void
}) {
  const phone = member.phone?.replace(/[^\d+]/g, '')
  const useSms = member.messageBy === 'sms'
  return (
    <li className="row row-owes">
      <div className="row-top">
        <span className="display row-num">{number}</span>
        <div className="row-info">
          <div className="row-name-line">
            <span className="display row-name">{member.name}</span>
            {isTurn && <TurnBadge />}
          </div>
          <span className="row-status-owes">
            <CircleAlert size={16} strokeWidth={2.25} aria-hidden />
            Not paid yet
          </span>
        </div>
        <Button variant="small" onClick={onMarkPaid}>
          Mark paid
        </Button>
      </div>
      {phone && (
        <div className="row-contact">
          <a className="contact-chip" href={`tel:${phone}`}>
            <Phone size={18} strokeWidth={2.25} aria-hidden />
            Call
          </a>
          <a
            className="contact-chip"
            href={useSms ? `sms:${phone}` : `https://wa.me/${phone.replace('+', '')}`}
            target={useSms ? undefined : '_blank'}
            rel="noreferrer"
          >
            <MessageCircle size={18} strokeWidth={2.25} aria-hidden />
            {useSms ? 'SMS' : 'WhatsApp'}
          </a>
        </div>
      )}
    </li>
  )
}

function TurnRow({ group: g, member, round }: { group: Group; member: Member; round: number }) {
  const navigate = useNavigate()
  const when = roundName(g, round)
  const collected = g.paidOut.includes(round)
  const now = round === g.round
  let status = `Waiting · ${when}`
  if (collected) status = `Collected · ${when}`
  else if (now) status = `Now · ${when}`
  return (
    <li>
      <button
        type="button"
        className={`row row-turn ${now ? 'is-now' : ''}`}
        onClick={() => navigate(`/groups/${g.id}/people/${member.id}`)}
      >
        <span className="display row-num">{round}</span>
        <span className="row-info">
          <span className="display row-name">{member.name}</span>
          <span className={collected ? 'row-status-paid' : now ? 'row-status-now' : 'muted'}>{status}</span>
        </span>
      </button>
    </li>
  )
}
