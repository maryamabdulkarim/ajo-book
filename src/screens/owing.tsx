import { useNavigate } from 'react-router-dom'
import { ChevronRight, CircleAlert, MessageCircle, MessageSquareText } from 'lucide-react'
import { Card, Notice, TopBar } from '../components/ui'
import { useStore } from '../data/store'
import { currentTurn, money, personOwed, smsLink, whatsappLink } from '../data/format'
import type { AppState, Group, Member } from '../data/types'
import './owing.css'

export interface Owing {
  g: Group
  m: Member
  amount: number
}

/** Everyone who owes money in any active group, most first */
export function whoOwes(state: AppState): Owing[] {
  const out: Owing[] = []
  for (const g of state.groups) {
    if (g.completedAt) continue
    const turn = currentTurn(g)
    for (const m of [...g.members, ...(g.left ?? [])]) {
      if (m.isHolder) continue
      const amount = personOwed(g, m, turn)
      if (amount > 0) out.push({ g, m, amount })
    }
  }
  return out.sort((a, b) => b.amount - a.amount)
}

/** One list of who owes, across every group */
export function OwingPage() {
  const { state } = useStore()
  const navigate = useNavigate()
  const list = whoOwes(state)
  const total = list.reduce((s, o) => s + o.amount, 0)
  const groups = new Set(list.map((o) => o.g.id)).size

  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar title="Who owes" onBack={() => navigate('/groups')} />
        {list.length === 0 ? (
          <Notice tone="green" title="Nobody owes anything">
            Everyone in your active groups is up to date.
          </Notice>
        ) : (
          <>
            <p className="owing-total">
              <span className="display owing-total-big">{money(total)}</span>
              <span className="muted">
                from {list.length} {list.length === 1 ? 'person' : 'people'} in {groups} {groups === 1 ? 'group' : 'groups'}
              </span>
            </p>
            <Card>
              <ul className="owing-list">
                {list.map(({ g, m, amount }) => {
                  const left = !g.members.includes(m)
                  const text = `Hello ${m.name}, a quick reminder for ${g.name}: you still owe ${money(amount)}. Thank you! — ${state.holderName || 'your ajo holder'}`
                  return (
                    <li key={`${g.id}:${m.id}`} className="owing-row">
                      <button
                        type="button"
                        className="owing-who"
                        disabled={left}
                        onClick={() => navigate(`/groups/${g.id}/people/${m.id}`)}
                      >
                        <span className="display owing-name">{m.name}</span>
                        <span className="muted">
                          {g.name}
                          {left ? ' · left the group' : m.stoppedAt ? ' · stopped paying' : ''}
                        </span>
                        <strong className="tone-red owing-amount">
                          <CircleAlert size={16} strokeWidth={2.25} aria-hidden /> Owes {money(amount)}
                        </strong>
                      </button>
                      {m.phone ? (
                        <a
                          className="btn btn-small"
                          href={m.whatsapp ? whatsappLink(m.phone, text) : smsLink(m.phone, text)}
                          target={m.whatsapp ? '_blank' : undefined}
                          rel="noreferrer"
                        >
                          {m.whatsapp ? <MessageCircle size={18} strokeWidth={2.25} aria-hidden /> : <MessageSquareText size={18} strokeWidth={2.25} aria-hidden />}
                          Remind
                        </a>
                      ) : (
                        !left && <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
                      )}
                    </li>
                  )
                })}
              </ul>
            </Card>
          </>
        )}
      </main>
    </div>
  )
}
