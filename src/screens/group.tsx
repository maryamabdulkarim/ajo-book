import { buzz } from '../data/feel'
import { CountUp, SavedLine } from '../components/feedback'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, CircleAlert, Crown, MessageCircle, Phone, Settings, WifiOff } from 'lucide-react'
import { BackButton, Button, Notice } from '../components/ui'
import { useGroup, useStore } from '../data/store'
import {
  thisTurn,
  arrears,
  carriedOwed,
  currentTurn,
  firstName,
  missedPayouts,
  dayMonth,
  isPaid,
  lastTurnDate,
  money,
  paidAmount,
  periodLabel,
  phoneDigits,
  turnName,
  turnDate,
  turnShort,
  turnTotals,
  owes,
  whatsappLink,
  smsLink,
} from '../data/format'
import type { Group, Member, PayMethod } from '../data/types'
import { Counts } from './groups'
import { GroupSheet } from './sheets'
import { GroupComplete } from './complete'
import './group.css'
import { t as tr } from '../i18n'

type Filter = 'all' | 'notPaid' | 'paid'

/** 04 Group page (collection day), with 08 Marked paid, 16 Paid out, 27 New month, 30 Offline and 39 filters.
 *  Sheets (pay out, swap, remind…) open on top of it from the route. */
export function GroupPage() {
  const { id, '*': sheet = '' } = useParams()
  const group = useGroup(id)
  const { state, dispatch, change, notify, toast, online } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('all')
  const [justPaid, setJustPaid] = useState<string | null>(null)

  const turn = group ? currentTurn(group) : 1

  // "January has started": say it once when the holder first opens the group in a new turn
  useEffect(() => {
    if (!group || group.completedAt) return
    const seen = state.seenTurn[group.id]
    if (seen !== turn) {
      if (seen !== undefined && seen < turn) notify(`${turnShort(group, turn)} has started`, { icon: 'calendar' })
      dispatch({ type: 'set', patch: { seenTurn: { ...state.seenTurn, [group.id]: turn } } })
    }
  }, [group, turn, state.seenTurn, dispatch, notify])

  // The fresh green row folds away when its toast goes
  useEffect(() => {
    if (!toast) setJustPaid(null)
  }, [toast])

  if (!group) {
    return (
      <div className="screen">
        <main className="screen-body">
          <BackButton onClick={() => navigate('/groups')} />
          <p style={{ marginTop: 24 }}>We couldn't find that group. It may have been deleted.</p>
        </main>
      </div>
    )
  }

  if (group.completedAt && !sheet) return <GroupComplete group={group} />

  const g = group
  const t = turnTotals(g, turn)
  const payout = g.payouts[turn]
  const back = arrears(g, turn)
  const pastTurns = [...new Set(back.map((a) => a.turn))]
  const missed = missedPayouts(g, turn)
  const carried = g.members.filter((m) => carriedOwed(g, m.id) > 0)

  function markCarriedPaid(m: Member) {
    const amount = carriedOwed(g, m.id)
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => {
          const rest = { ...x.carried }
          delete rest[m.id]
          return { ...x, carried: rest }
        },
        log: { kind: 'paid', text: `You marked ${m.name}'s ${money(amount)} from last round paid` },
      },
      `${m.name}'s last round is paid`,
    )
  }

  function markPaid(m: Member, forTurn: number) {
    const already = paidAmount(g, forTurn, m.id)
    const prev = g.payments[forTurn]?.[m.id]
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({
          ...x,
          payments: {
            ...x.payments,
            [forTurn]: {
              ...x.payments[forTurn],
              [m.id]: { amount: x.amount, method: prev?.method ?? 'Cash', at: new Date().toISOString() },
            },
          },
        }),
        log: {
          kind: 'paid',
          text:
            already > 0
              ? `You marked ${m.name}'s ${turnShort(g, forTurn)} balance paid · ${money(g.amount - already)}`
              : `You marked ${m.name} paid${forTurn !== turn ? ` for ${turnShort(g, forTurn)}` : ''} · Cash`,
        },
      },
      online ? `${m.name} is paid` : 'Saved on this phone · will sync later',
      online ? 'check' : 'saved',
    )
    buzz('paid')
    if (forTurn === turn) setJustPaid(m.id)
  }

  function setMethod(m: Member, method: PayMethod) {
    dispatch({
      type: 'updateGroup',
      id: g.id,
      update: (x) => ({
        ...x,
        payments: { ...x.payments, [turn]: { ...x.payments[turn], [m.id]: { ...x.payments[turn][m.id], method } } },
      }),
      log: { kind: 'edit', text: `You changed ${m.name}'s ${turnShort(g, turn)} payment to ${method}` },
    })
  }

  const shown = g.members
    .map((m, i) => ({ m, n: i + 1 }))
    .filter(({ m }) => (filter === 'all' ? true : filter === 'paid' ? isPaid(g, turn, m) : !isPaid(g, turn, m)))

  const next = g.members[turn] // person after this turn

  /** "Collects 18 December" / "Collected November", so one list shows both who paid and whose turn is when */
  function turnLine(n: number): string | undefined {
    // Short dates ("Feb", "19 Dec") keep this line on one line beside the Mark paid button on small phones
    const when = turnDate(g, n).toLocaleDateString('en-GB', g.frequency === 'monthly' ? { month: 'short' } : { day: 'numeric', month: 'short' })
    if (g.payouts[n]) return `${tr('Collected')} ${when}`
    if (n <= turn) return undefined
    return `${tr('Collects')} ${when}`
  }
  const base = `/groups/${g.id}`

  return (
    <div className="screen has-footer">
      <main className="screen-body group">
        <div className="group-bar">
          <BackButton onClick={() => navigate('/groups')} />
          <button type="button" className="bar-link" onClick={() => navigate(`${base}/settings`)}>
            <Settings size={20} strokeWidth={2.25} aria-hidden />
            {tr('Settings')}
          </button>
        </div>

        {!online && (
          <Notice tone="cream" icon={<WifiOff size={20} strokeWidth={2.25} aria-hidden />} title={tr("You're offline")}>
            <span className="muted">
              {tr('Keep marking payments. They are saved on this phone and will sync when network returns.')}
            </span>
          </Notice>
        )}

        <h1 className="display group-title">{g.name}</h1>

        <section className="group-summary" aria-label="This turn">
          <p className="muted">
            {tr(`${periodLabel(g.frequency)} {n} of {total}`, { n: turn, total: g.members.length })} · {turnName(g, turn)}
            {payout ? ` · ${tr('paid out')}` : ''}
          </p>
          <div className="pot-card">
            <span className="pot-label">{tr('Collected')}</span>
            <CountUp className="display pot-big" value={t.collected} />
            <span className="pot-of">{tr('of {pot} full pot', { pot: money(t.pot) })}</span>
            <span className="pot-bar" role="img" aria-label={`${money(t.collected)} of ${money(t.pot)} collected`}>
              {t.collected > 0 && <span className="pot-bar-fill" style={{ width: `${t.pot ? Math.min(100, (t.collected / t.pot) * 100) : 0}%` }} />}
            </span>
            {t.owed > 0 ? (
              <>
                <Counts paid={t.paidCount} notPaid={t.notPaidCount} />
                <p className="pot-foot is-owed">
                  <CircleAlert size={22} strokeWidth={2.25} aria-hidden />
                  <span>{tr('Still to collect')}</span>
                  <strong className="display pot-mid">{money(t.owed)}</strong>
                </p>
              </>
            ) : (
              <p className="pot-foot is-done">
                <Check size={22} strokeWidth={2.5} aria-hidden />
                <span>{t.notPaidCount === 0 ? tr('Everyone has paid') : tr('Full pot collected')}</span>
              </p>
            )}
          </div>
          <SavedLine />
        </section>

        {missed.map((mt) => {
          const who = g.members[mt - 1]
          if (!who) return null
          return (
            <section key={mt} className="late-card" aria-label={`Not paid out for ${turnShort(g, mt)}`}>
              <p className="owed-title">
                <CircleAlert size={20} strokeWidth={2.25} aria-hidden />
                {tr('Not paid out yet · {date}', { date: turnShort(g, mt) })}
              </p>
              <p className="muted">
                {tr("{name}'s turn was {date}. Record it when you give them the money, or if you already did.", { name: who.name, date: turnName(g, mt) })}
              </p>
              <Button variant="secondary" onClick={() => navigate(`${base}/pay-out/${mt}`)}>
                {tr('Pay out to {name}', { name: who.name })}
              </Button>
            </section>
          )
        })}

        {t.collector && !payout && (
          <section className="turn-card" aria-label="Whose turn">
            <div className="turn-card-who">
              <Crown size={28} strokeWidth={2} aria-hidden className="turn-card-crown" />
              <div className="turn-card-text">
                <p className="muted turn-card-label">{tr(thisTurn(g))}</p>
                <p className="display turn-card-name">{t.collector.name}</p>
                <p className="turn-card-potline">{tr('Full pot {pot}', { pot: money(t.pot) })}</p>
              </div>
            </div>
            {t.notPaidCount === 0 ? (
              <Button onClick={() => navigate(`${base}/pay-out`)}>{tr('Pay out to {name}', { name: firstName(t.collector.name) })}</Button>
            ) : (
              <Button variant="secondary" onClick={() => navigate(`${base}/pay-out`)}>
                {tr('Pay out early')}
              </Button>
            )}
          </section>
        )}

        {payout && t.collector && (
          <section className="paid-out-card" aria-label="Paid out">
            <div className="turn-card-who">
              <Check size={26} strokeWidth={2.5} aria-hidden className="tone-green" />
              <div className="turn-card-text">
                <p className="muted turn-card-label">{tr('Paid out')}</p>
                <p className="display turn-card-name">{t.collector.name}</p>
              </div>
              <div className="turn-card-pot">
                <strong>{money(payout.amount)}</strong>
                <span className="muted">on {dayMonth(payout.at)}</span>
              </div>
            </div>
            {next && (
              <div className="next-chip">
                <Crown size={20} strokeWidth={2} aria-hidden />
                <strong>{tr('Next: {name} · {date}', { name: next.name, date: turnName(g, turn + 1) })}</strong>
              </div>
            )}
          </section>
        )}

        {pastTurns.map((pt) => {
          const rows = back.filter((a) => a.turn === pt)
          const sum = rows.reduce((s, r) => s + r.owes, 0)
          return (
            <section key={pt} className="owed-box" aria-label={`Still owed from ${turnShort(g, pt)}`}>
              <div className="owed-head">
                <p className="owed-title">
                  <CircleAlert size={20} strokeWidth={2.25} aria-hidden />
                  {tr('Still owed from {date}', { date: turnShort(g, pt) })}
                </p>
                <p className="muted">{tr('{amount} · paying now records it for {date}.', { amount: money(sum), date: turnShort(g, pt) })}</p>
              </div>
              <ul className="owed-list">
                {rows.map((r) => (
                  <NotPaidRow
                    key={r.member.id}
                    member={r.member}
                    number={r.number}
                    isTurn={false}
                    partPaid={r.paid}
                    owesText={tr('Owes {amount}', { amount: money(r.owes) })}
                    onMarkPaid={() => (r.paid > 0 ? navigate(`${base}/part/${pt}/${r.member.id}`) : markPaid(r.member, pt))}
                  />
                ))}
              </ul>
            </section>
          )
        })}

        {carried.length > 0 && (
          <section className="owed-box" aria-label="Still owed from last round">
            <div className="owed-head">
              <p className="owed-title">
                <CircleAlert size={20} strokeWidth={2.25} aria-hidden />
                {tr('Still owed from last round')}
              </p>
              <p className="muted">
                {tr('{amount} · carried over when this round started.', { amount: money(carried.reduce((s, m) => s + carriedOwed(g, m.id), 0)) })}
              </p>
            </div>
            <ul className="owed-list">
              {carried.map((m) => (
                <NotPaidRow
                  key={m.id}
                  member={m}
                  number={g.members.indexOf(m) + 1}
                  isTurn={false}
                  partPaid={0}
                  owesText={tr('Owes {amount}', { amount: money(carriedOwed(g, m.id)) })}
                  onMarkPaid={() => markCarriedPaid(m)}
                />
              ))}
            </ul>
          </section>
        )}

        <div className="section-head">
          <h2 className="display section-title">{tr('People')}</h2>
          <span className="muted">
            {tr('Ends {date}', {
              date: g.frequency === 'monthly' ? lastTurnDate(g).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : turnName(g, g.members.length),
            })}
          </span>
        </div>

        <div className="filters" role="group" aria-label="Show">
          <FilterChip on={filter === 'all'} onClick={() => setFilter('all')}>
            {tr('All {n}', { n: g.members.length })}
          </FilterChip>
          <FilterChip on={filter === 'notPaid'} onClick={() => setFilter('notPaid')}>
            {tr('Not paid {n}', { n: t.notPaidCount })}
          </FilterChip>
          <FilterChip on={filter === 'paid'} onClick={() => setFilter('paid')}>
            {tr('Paid {n}', { n: t.paidCount })}
          </FilterChip>
        </div>

        <ul className="ledger">
          {shown.map(({ m, n }) =>
            isPaid(g, turn, m) ? (
              <PaidRow
                key={m.id}
                group={g}
                turn={turn}
                member={m}
                number={n}
                isTurn={n === turn}
                turnLine={turnLine(n)}
                expanded={m.id === justPaid}
                onMethod={(method) => setMethod(m, method)}
                onPart={() => navigate(`${base}/part/${turn}/${m.id}`)}
                onOpen={() => navigate(`${base}/people/${m.id}`)}
              />
            ) : (
              <NotPaidRow
                key={m.id}
                member={m}
                number={n}
                isTurn={n === turn}
                turnLine={turnLine(n)}
                partPaid={paidAmount(g, turn, m.id)}
                owesText={tr('Owes {amount}', { amount: money(owes(g, turn, m)) })}
                onMarkPaid={() =>
                  paidAmount(g, turn, m.id) > 0 ? navigate(`${base}/part/${turn}/${m.id}`) : markPaid(m, turn)
                }
                onOpen={() => navigate(`${base}/people/${m.id}`)}
              />
            ),
          )}
          {shown.length === 0 && (
            <li className="ledger-empty muted">
              {filter === 'paid' ? tr('Nobody has paid yet.') : tr('Everyone has paid.')}
            </li>
          )}
        </ul>

        <Button variant="secondary" onClick={() => navigate(`${base}/changes`)}>
          {tr('Something changed?')}
        </Button>
      </main>

      <footer className="screen-footer">
        <Button onClick={() => navigate(`${base}/share`)}>{tr('Share list')}</Button>
        {/* Nobody left to remind once everyone has paid */}
        {t.notPaidCount > 0 && (
          <Button variant="secondary" onClick={() => navigate(`${base}/remind`)}>
            {tr('Remind')}
          </Button>
        )}
      </footer>

      {sheet && <GroupSheet group={g} turn={turn} sheet={sheet} close={() => navigate(base)} />}
    </div>
  )
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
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
      {tr('Turn')}
    </span>
  )
}

function PaidRow({
  group,
  turn,
  member,
  number,
  isTurn,
  turnLine,
  expanded,
  onMethod,
  onPart,
  onOpen,
}: {
  group: Group
  turn: number
  member: Member
  number: number
  isTurn: boolean
  turnLine?: string
  expanded: boolean
  onMethod: (m: PayMethod) => void
  onPart: () => void
  onOpen: () => void
}) {
  const p = group.payments[turn][member.id]
  return (
    <li className={`row row-paid ${expanded ? 'is-fresh' : ''}`}>
      <div className="row-top">
        <span className="display row-num">{number}</span>
        <div className="row-info">
          <div className="row-name-line">
            <span className="display row-name">{member.name}</span>
            {isTurn && <TurnBadge />}
            {member.isHolder && <span className="you-badge">{tr('You')}</span>}
          </div>
          {member.partner && <span className="muted row-partner">Shared with {member.partner.name}</span>}
          {turnLine && <span className="muted row-turn-line">{turnLine}</span>}
          {/* The tick sits with the words, so "Paid" never relies on colour or a lone icon */}
          <span className="row-status-paid">
            <span className="paid-tick" aria-hidden>
              <Check size={14} strokeWidth={3.5} />
            </span>
            {tr('Paid {amount}', { amount: money(p.amount) })}
          </span>
          {!expanded && <span className="muted row-method">{tr('by {method}', { method: tr(p.method) })}</span>}
        </div>
        {!expanded && (
          <Button variant="small-outline" onClick={onOpen}>
            {tr('Change')}
          </Button>
        )}
      </div>
      {expanded && (
        <div className="row-extra">
          <span className="paid-by-label">{tr('Paid by')}</span>
          <div className="paid-by" role="group" aria-label="Paid by">
            {(['Cash', 'Transfer'] as PayMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`method ${p.method === m ? 'is-on' : ''}`}
                aria-pressed={p.method === m}
                onClick={() => onMethod(m)}
              >
                {p.method === m && <Check size={18} strokeWidth={2.5} aria-hidden />}
                {tr(m)}
              </button>
            ))}
          </div>
          <button type="button" className="row-link" onClick={onPart}>
            {tr('Paid only part?')}
          </button>
        </div>
      )}
    </li>
  )
}

export function NotPaidRow({
  member,
  number,
  isTurn,
  turnLine,
  partPaid,
  owesText,
  onMarkPaid,
  onOpen,
}: {
  member: Member
  /** Turn number, or 0 for someone who has left */
  number: number
  isTurn: boolean
  turnLine?: string
  partPaid: number
  owesText?: string
  onMarkPaid: () => void
  onOpen?: () => void
}) {
  const phone = phoneDigits(member.phone)
  const backupPhone = member.stoppedAt ? phoneDigits(member.backup?.phone) : ''
  const left = number === 0
  return (
    <li className="row row-owes">
      <div className="row-top">
        <span className="display row-num">{left ? '–' : number}</span>
        <div className="row-info">
          <div className="row-name-line">
            {onOpen ? (
              <button type="button" className="display row-name row-name-btn" onClick={onOpen}>
                {member.name}
              </button>
            ) : (
              <span className="display row-name">{member.name}</span>
            )}
            {isTurn && <TurnBadge />}
            {member.isHolder && <span className="you-badge">{tr('You')}</span>}
          </div>
          {member.partner && <span className="muted row-partner">Shared with {member.partner.name}</span>}
          {turnLine && <span className="muted row-turn-line">{turnLine}</span>}
          {/* "Owes ₦40,000" in words, so red is never the only signal; no icon, so the amount stays on one line */}
          <span className="row-status-owes">
            {member.stoppedAt ? `${tr('Stopped paying')} · ` : left ? `${tr('Left the group')} · ` : ''}
            {partPaid > 0 ? `${tr('Part paid · {amount}', { amount: money(partPaid) })} · ${owesText ?? ''}` : (owesText ?? tr('Not paid yet'))}
          </span>
        </div>
        <Button variant="small" onClick={onMarkPaid}>
          {partPaid > 0 ? tr('Pay rest') : tr('Mark paid')}
        </Button>
      </div>
      {(phone || backupPhone) && (
        <div className="row-contact">
          {phone && (
            <>
              <a className="contact-chip" href={`tel:${phone}`}>
                <Phone size={18} strokeWidth={2.25} aria-hidden />
                {tr('Call')}
              </a>
              <a
                className="contact-chip"
                href={member.whatsapp ? whatsappLink(member.phone, '') : smsLink(member.phone, '')}
                target={member.whatsapp ? '_blank' : undefined}
                rel="noreferrer"
              >
                <MessageCircle size={18} strokeWidth={2.25} aria-hidden />
                {member.whatsapp ? 'WhatsApp' : 'SMS'}
              </a>
            </>
          )}
          {backupPhone && (
            <a className="contact-chip" href={`tel:${backupPhone}`}>
              <Phone size={18} strokeWidth={2.25} aria-hidden />
              {tr('Call {name}', { name: firstName(member.backup!.name || 'backup') })}
            </a>
          )}
        </div>
      )}
    </li>
  )
}
