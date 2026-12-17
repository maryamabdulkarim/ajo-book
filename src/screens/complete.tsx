import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, CircleAlert, Star } from 'lucide-react'
import { BackButton, Button, Card, InfoRow } from '../components/ui'
import { useStore } from '../data/store'
import { carriedOwed, money, roundDebts, shortMonthYear, smsLink, turnDate, turnShort, whatsappLink } from '../data/format'
import type { Group } from '../data/types'
import './complete.css'

/** 17 Group complete */
export function GroupComplete({ group: g }: { group: Group }) {
  const { state } = useStore()
  const navigate = useNavigate()
  const n = g.members.length
  const paidOut = Object.values(g.payouts).reduce((s, p) => s + p.amount, 0)
  const owing = roundDebts(g).map((d) => ({
    name: d.member.name,
    phone: d.member.phone,
    whatsapp: d.member.whatsapp,
    amount: d.amount,
    turns: [...(carriedOwed(g, d.member.id) > 0 ? ['last round'] : []), ...d.turns.map((t) => turnShort(g, t).slice(0, 3))],
  }))
  const moved = g.carriedTo ? [...g.members, ...(g.left ?? [])].filter((m) => g.carriedTo!.memberIds.includes(m.id)) : []
  const totalOwed = owing.reduce((s, o) => s + o.amount, 0)
  const from = shortMonthYear(turnDate(g, 1))
  const to = shortMonthYear(turnDate(g, n))

  const summary =
    `${g.name} is complete: all ${n} turns done (${from} to ${to}). ${money(paidOut)} paid out.` +
    (totalOwed > 0 ? ` Still owed: ${owing.map((o) => `${o.name} ${money(o.amount)}`).join(', ')}.` : ' Everyone paid in full.') +
    ` Thank you all! — ${state.holderName}`

  return (
    <div className="screen">
      <main className="screen-body page complete">
        <div className="top-bar">
          <BackButton onClick={() => navigate('/groups')} />
          <h1 className="display top-bar-title">{g.name}</h1>
        </div>
        <div className="complete-hero">
          <span className="complete-star" aria-hidden>
            <Star size={40} strokeWidth={2.25} />
          </span>
          <h2 className="display complete-title">This round is complete</h2>
          <p className="muted">
            All {n} turns done · {from} to {to}
          </p>
        </div>
        <p className="money-hero">
          <span className="money-label">Total paid out</span>
          <span className="display money-big tone-green">{money(paidOut)}</span>
        </p>
        <Card>
          <InfoRow label="Turns completed" value={`${Object.keys(g.payouts).length} of ${n}`} />
          <InfoRow label="Still owed" value={money(totalOwed)} tone={totalOwed > 0 ? 'red' : 'green'} />
        </Card>
        {owing.map((o) => {
          const text = `Hello ${o.name}, ${g.name} has finished. You still owe ${money(o.amount)}. Please pay when you can. Thank you! — ${state.holderName}`
          return (
            <div key={o.name} className="owing-card">
              <CircleAlert size={22} strokeWidth={2.25} aria-hidden className="tone-red" />
              <div className="owing-text">
                <span className="display owing-name">{o.name}</span>
                <strong className="tone-red">
                  Owes {money(o.amount)} · {o.turns.join(', ')}
                </strong>
              </div>
              {o.phone && (
                <a
                  className="btn btn-small"
                  href={o.whatsapp ? whatsappLink(o.phone, text) : smsLink(o.phone, text)}
                  target={o.whatsapp ? '_blank' : undefined}
                  rel="noreferrer"
                >
                  Remind
                </a>
              )}
            </div>
          )
        })}
        <div className="spacer" />
        <button type="button" className="moved-banner" onClick={() => navigate('/groups?tab=completed')}>
          <Check size={20} strokeWidth={2.5} aria-hidden className="tone-green" />
          <strong className="tone-green">Moved to Completed</strong>
          <span className="moved-view">
            View <ChevronRight size={20} strokeWidth={2.25} aria-hidden />
          </span>
        </button>
        {moved.length > 0 && (
          <p className="muted" style={{ lineHeight: 1.45 }}>
            What {moved.map((m) => m.name).join(', ')} still owed was moved to the next round.
          </p>
        )}
        <Button onClick={() => navigate(`/groups/${g.id}/new-round`)}>Start a new round</Button>
        <p className="small-print">Check the people, order and amount first.</p>
        <a className="btn btn-secondary" href={whatsappLink('', summary)} target="_blank" rel="noreferrer">
          Share summary on WhatsApp
        </a>
      </main>
    </div>
  )
}
