import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, CircleAlert, Star } from 'lucide-react'
import { BackButton, Button, Card, InfoRow } from '../components/ui'
import { useStore } from '../data/store'
import { linkCode, money, owes, shortMonthYear, smsLink, turnDate, turnShort, uid, whatsappLink } from '../data/format'
import type { Group } from '../data/types'
import './complete.css'

/** 17 Group complete */
export function GroupComplete({ group: g }: { group: Group }) {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const n = g.members.length
  const paidOut = Object.values(g.payouts).reduce((s, p) => s + p.amount, 0)
  const owing: { name: string; phone?: string; whatsapp: boolean; amount: number; turns: string[] }[] = []
  g.members.forEach((m) => {
    let amount = 0
    const turns: string[] = []
    for (let t = 1; t <= n; t++) {
      const o = owes(g, t, m)
      if (o > 0) {
        amount += o
        turns.push(turnShort(g, t).slice(0, 3))
      }
    }
    if (amount > 0) owing.push({ name: m.name, phone: m.phone, whatsapp: m.whatsapp, amount, turns })
  })
  const totalOwed = owing.reduce((s, o) => s + o.amount, 0)
  const from = shortMonthYear(turnDate(g, 1))
  const to = shortMonthYear(turnDate(g, n))

  const summary =
    `${g.name} is complete: all ${n} turns done (${from} to ${to}). ${money(paidOut)} paid out.` +
    (totalOwed > 0 ? ` Still owed: ${owing.map((o) => `${o.name} ${money(o.amount)}`).join(', ')}.` : ' Everyone paid in full.') +
    ` Thank you all! — ${state.holderName}`

  function newRound() {
    const next = turnDate(g, n + 1)
    const id = uid()
    dispatch({
      type: 'addGroup',
      group: {
        ...g,
        id,
        startDate: next.toISOString(),
        payments: {},
        payouts: {},
        completedAt: undefined,
        createdAt: new Date().toISOString(),
        history: [{ at: new Date().toISOString(), kind: 'create', text: `You started a new round of ${g.name}` }],
        link: { ...g.link, code: linkCode(g.name) },
      },
    })
    navigate(`/groups/${id}`, { replace: true })
  }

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
        <Card>
          <InfoRow label="Turns completed" value={`${Object.keys(g.payouts).length} of ${n}`} />
          <InfoRow label="Total paid out" value={money(paidOut)} tone="green" />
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
        <Button onClick={newRound}>Start a new round</Button>
        <p className="small-print">Same people and amount. You can change the order first.</p>
        <a className="btn btn-secondary" href={whatsappLink('', summary)} target="_blank" rel="noreferrer">
          Share summary on WhatsApp
        </a>
      </main>
    </div>
  )
}
