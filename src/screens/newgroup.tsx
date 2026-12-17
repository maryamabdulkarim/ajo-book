import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, CircleAlert, History, Plus, Trash2 } from 'lucide-react'
import { Button, Card, Disclosure, Field, MoneyField, Notice, Segmented, TopBar, toNumber } from '../components/ui'
import { useGroup, useStore } from '../data/store'
import { currentTurn, dateInput, linkCode, money, roundDebts, turnDate, turnName, turnShort, uid } from '../data/format'
import type { Contact, Frequency, Group, Member, Payment, Payout } from '../data/types'
import './newgroup.css'

interface Draft {
  key: string
  name: string
  phone: string
  wa: 'yes' | 'no'
  /** Phone is optional at set-up: shown once asked for */
  showPhone?: boolean
  backup?: Contact
  /** The person's id in the round before, when starting a new round */
  was?: string
}

const blank = (): Draft => ({ key: uid(), name: '', phone: '', wa: 'yes' })

/** 12 New group */
export function NewGroup() {
  return <GroupForm />
}

/** Start the next round of a finished group: same people and amount to begin with, all changeable */
export function NewRound() {
  const { id } = useParams()
  const group = useGroup(id)
  if (!group || !group.completedAt) return <Navigate to={group ? `/groups/${group.id}` : '/groups'} replace />
  return <GroupForm from={group} />
}

function GroupForm({ from }: { from?: Group }) {
  const { dispatch } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState(from?.name ?? '')
  const [amount, setAmount] = useState(from ? from.amount.toLocaleString('en-NG') : '')
  const [fee, setFee] = useState(from?.fee ? from.fee.toLocaleString('en-NG') : '')
  const [freq, setFreq] = useState<Frequency>(from?.frequency ?? 'monthly')
  const [start, setStart] = useState(() => dateInput(from ? turnDate(from, from.members.length + 1) : new Date()))
  const [people, setPeople] = useState<Draft[]>(() =>
    from
      ? from.members.map((m) => ({ key: uid(), name: m.name, phone: m.phone ?? '', wa: m.whatsapp ? 'yes' : 'no', backup: m.backup, was: m.id }))
      : [blank(), blank()],
  )
  const [tried, setTried] = useState(false)
  // Bringing in a group that is already running
  const [everyonePaid, setEveryonePaid] = useState(true)
  const [notCollected, setNotCollected] = useState<Set<number>>(new Set())
  // Starting a new round
  const debts = from ? roundDebts(from) : []
  const [carry, setCarry] = useState(true)

  const n = people.length
  const amt = toNumber(amount)
  const [y, mo, d] = start.split('-').map(Number)
  const startDate = new Date(y, (mo || 1) - 1, d || 1)
  const preview = { startDate: startDate.toISOString(), frequency: freq, members: people } as unknown as Group
  const runFrom = freq === 'monthly' ? startDate.toLocaleDateString('en-GB', { month: 'long' }) : startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const endDate = turnDate(preview, n)
  const runTo = freq === 'monthly' ? endDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const per = freq === 'daily' ? 'day' : freq === 'weekly' ? 'week' : 'month'
  // If the first collection is in the past, the group is already partway through
  const nowTurn = from ? 1 : currentTurn(preview)
  const pastTurns = Array.from({ length: nowTurn - 1 }, (_, i) => i + 1)
  const staying = new Set(people.map((p) => p.was).filter(Boolean))
  const carried = debts.filter((x) => staying.has(x.member.id))
  const leaving = debts.filter((x) => !staying.has(x.member.id))

  const errors = {
    name: !name.trim() ? 'Add a name for the group' : '',
    amount: amt <= 0 ? 'Add how much each person pays' : '',
    fee: toNumber(fee) >= amt * n && amt > 0 ? 'The fee must be less than the pot' : '',
    people: people.map((p, i) => (!p.name.trim() ? `Add a name for turn ${i + 1}` : '')),
  }
  const ok = !errors.name && !errors.amount && !errors.fee && errors.people.every((e) => !e) && n >= 2

  function update(key: string, patch: Partial<Draft>) {
    setPeople((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)))
  }

  function move(i: number, by: -1 | 1) {
    setPeople((ps) => {
      const next = [...ps]
      ;[next[i], next[i + by]] = [next[i + by], next[i]]
      return next
    })
  }

  function create() {
    setTried(true)
    if (!ok) {
      // Take the holder to the first thing that needs fixing
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    const id = uid()
    const now = new Date().toISOString()
    const members: Member[] = people.map((p) => ({
      id: uid(),
      name: p.name.trim(),
      phone: p.phone.trim() || undefined,
      whatsapp: p.wa === 'yes',
      ...(p.backup ? { backup: p.backup } : {}),
    }))
    const g: Group = {
      id,
      name: name.trim(),
      amount: amt,
      fee: toNumber(fee),
      frequency: freq,
      startDate: startDate.toISOString(),
      members,
      payments: {},
      payouts: {},
      history: [{ at: now, kind: 'create', text: from ? `You started a new round of ${from.name}` : `You created ${name.trim()}` }],
      link: from ? { ...from.link, code: linkCode(name) } : { on: false, mode: 'own', code: linkCode(name) },
      createdAt: now,
    }

    // Already running: fill in the turns before today as the holder described them
    if (pastTurns.length > 0) {
      const potFee = Math.min(g.fee, amt * n)
      for (const t of pastTurns) {
        const at = new Date(turnDate(g, t).getTime() + 12 * 3600 * 1000).toISOString()
        if (everyonePaid) {
          g.payments[t] = Object.fromEntries(members.map((m): [string, Payment] => [m.id, { amount: amt, method: 'Cash', at }]))
        }
        if (!notCollected.has(t)) g.payouts[t] = { amount: amt * n - potFee, fee: potFee, memberId: members[t - 1].id, at } satisfies Payout
      }
      const collected = pastTurns.filter((t) => !notCollected.has(t)).length
      g.history.unshift({
        at: new Date(Date.parse(now) + 1).toISOString(),
        kind: 'edit',
        text: `You brought in the group at turn ${nowTurn}: earlier turns ${everyonePaid ? 'paid by everyone' : 'left for you to fill in'}, ${collected} of ${pastTurns.length} paid out`,
      })
    }

    // New round: carry what people still owe, and note it on the old round
    if (from && carry && carried.length > 0) {
      const byOld = new Map(people.map((p, i) => [p.was, members[i].id]))
      g.carried = Object.fromEntries(carried.map((x) => [byOld.get(x.member.id)!, x.amount]))
      g.history.unshift({
        at: new Date(Date.parse(now) + 1).toISOString(),
        kind: 'edit',
        text: `You carried over ${money(carried.reduce((s, x) => s + x.amount, 0))} still owed from last round`,
      })
      dispatch({
        type: 'updateGroup',
        id: from.id,
        update: (x) => ({ ...x, carriedTo: { groupId: id, memberIds: carried.map((c) => c.member.id) } }),
        log: { kind: 'edit', text: `You moved what ${carried.map((c) => c.member.name).join(', ')} still owe to the new round` },
      })
    }

    dispatch({ type: 'addGroup', group: g })
    dispatch({ type: 'set', patch: { onboarded: true } })
    navigate(`/groups/${id}`, { replace: true })
  }

  return (
    <div className="screen has-footer">
      <main className="screen-body page new-group">
        <TopBar title={from ? 'Next round' : 'New group'} onBack={() => navigate(-1)} />
        {from && (
          <p className="muted" style={{ lineHeight: 1.45, marginTop: -8 }}>
            Same people and amount as last time. Change anything before you start.
          </p>
        )}
        <Field id="g-name" label="Group name" quiet placeholder="e.g. Balogun Ajo" value={name} onChange={(e) => setName(e.target.value)} error={tried ? errors.name : undefined} />
        <MoneyField id="g-amount" label="Amount each person pays" value={amount} onChange={setAmount} error={tried ? errors.amount : undefined} />
        <p className="sheet-label">How often</p>
        <Segmented
          label="How often"
          value={freq}
          onChange={setFreq}
          options={[
            { value: 'daily', label: 'Daily' },
            { value: 'weekly', label: 'Weekly' },
            { value: 'monthly', label: 'Monthly' },
          ]}
        />
        <div className="field">
          <label htmlFor="g-start" className="field-label">
            First collection
          </label>
          <div className="date-input quiet">
            <input id="g-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          {!from && <p className="muted field-hint">Already running? Pick the day of the very first collection.</p>}
        </div>

        <Disclosure title="Do you take a holder fee?" sub="Most holders don't. Open only if you do." defaultOpen={Boolean(from?.fee) || Boolean(tried && errors.fee)}>
          <div className="field">
            <MoneyField id="g-fee" label="Your fee from each pay out" value={fee} onChange={setFee} error={tried ? errors.fee : undefined} />
            <p className="muted field-hint">It comes out of the pot before you pay out. Leave empty for no fee.</p>
          </div>
        </Disclosure>

        <h2 className="display section-title">People</h2>
        <p className="muted" style={{ marginTop: -8, lineHeight: 1.45 }}>
          Add them in turn order. Person 1 collects first. Phone numbers can wait: add them now or later.
        </p>
        {people.map((p, i) => (
          <div key={p.key} className="person-card">
            <div className="person-card-head">
              <h3 className="display person-card-title">Turn {i + 1}</h3>
              <div className="person-card-actions">
                {i > 0 && (
                  <button type="button" className="bar-link" onClick={() => move(i, -1)} aria-label={`Move turn ${i + 1} up`}>
                    <ArrowUp size={18} strokeWidth={2.25} aria-hidden /> Up
                  </button>
                )}
                {i < n - 1 && (
                  <button type="button" className="bar-link" onClick={() => move(i, 1)} aria-label={`Move turn ${i + 1} down`}>
                    <ArrowDown size={18} strokeWidth={2.25} aria-hidden /> Down
                  </button>
                )}
                {n > 2 && (
                  <button type="button" className="bar-link tone-red" onClick={() => setPeople((ps) => ps.filter((x) => x.key !== p.key))}>
                    <Trash2 size={18} strokeWidth={2.25} aria-hidden /> Remove
                  </button>
                )}
              </div>
            </div>
            <Field
              id={`p-${p.key}-name`}
              label="Name"
              quiet
              placeholder="e.g. Iya Bose"
              value={p.name}
              onChange={(e) => update(p.key, { name: e.target.value })}
              error={tried ? errors.people[i] : undefined}
            />
            {p.showPhone || p.phone ? (
              <>
                <Field
                  id={`p-${p.key}-phone`}
                  label="Phone (optional)"
                  quiet
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g. 0803 000 0000"
                  value={p.phone}
                  onChange={(e) => update(p.key, { phone: e.target.value })}
                />
                <div className="wa-line">
                  <strong>Has WhatsApp?</strong>
                  <Segmented small label={`Turn ${i + 1} has WhatsApp?`} value={p.wa} onChange={(v) => update(p.key, { wa: v })} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
                </div>
              </>
            ) : (
              <button type="button" className="bar-link add-phone" onClick={() => update(p.key, { showPhone: true })}>
                <Plus size={18} strokeWidth={2.5} aria-hidden /> Add phone number
              </button>
            )}
          </div>
        ))}
        <Button variant="secondary" onClick={() => setPeople((ps) => [...ps, blank()])}>
          <Plus size={20} strokeWidth={2.5} aria-hidden /> Add person
        </Button>
        <Notice tone="turn" title={`${n} people · ${money(amt * n)} pot each ${per}`}>
          <span className="muted">
            Runs {runFrom} to {runTo}. Add more people to make it longer.
          </span>
        </Notice>

        {pastTurns.length > 0 && (
          <section className="started-card" aria-label="This group already started">
            <h2 className="display section-title with-icon">
              <History size={24} strokeWidth={2.25} aria-hidden /> Already running
            </h2>
            <p className="muted">
              With this first collection, today is turn {nowTurn} of {n} ({turnName(preview, nowTurn)}). Tell us what happened before, so
              nobody shows as owing by mistake.
            </p>
            <div className="ask">
              <p className="ask-q">Did everyone pay for the earlier turns?</p>
              <Segmented
                label="Did everyone pay for the earlier turns?"
                value={everyonePaid ? 'yes' : 'no'}
                onChange={(v) => setEveryonePaid(v === 'yes')}
                options={[
                  { value: 'yes', label: 'Yes, all paid' },
                  { value: 'no', label: 'No, some owe' },
                ]}
              />
              {!everyonePaid && <p className="muted">You'll mark who paid on the group page.</p>}
            </div>
            <p className="sheet-label">Who has already collected?</p>
            <Card>
              {pastTurns.map((t) => {
                const on = !notCollected.has(t)
                const who = people[t - 1]?.name.trim() || `Turn ${t}`
                return (
                  <div key={t} className="started-row">
                    <span className="display row-num">{t}</span>
                    <span className="started-text">
                      <strong>{who}</strong>
                      <span className="muted">
                        {turnShort(preview, t)} · {on ? 'Collected' : 'Not paid out yet'}
                      </span>
                    </span>
                    <Segmented
                      small
                      label={`Has ${who} collected?`}
                      value={on ? 'yes' : 'no'}
                      options={[
                        { value: 'yes', label: 'Yes' },
                        { value: 'no', label: 'Not yet' },
                      ]}
                      onChange={(answer) => {
                        const v = answer === 'yes'
                        setNotCollected((s) => {
                          const next = new Set(s)
                          if (v) next.delete(t)
                          else next.add(t)
                          return next
                        })
                      }}
                    />
                  </div>
                )
              })}
            </Card>
          </section>
        )}

        {from && debts.length > 0 && (
          <section className="started-card" aria-label="Still owed from last round">
            <h2 className="display section-title with-icon">
              <CircleAlert size={24} strokeWidth={2.25} aria-hidden /> Still owed
            </h2>
            {carried.length > 0 && (
              <div className="ask">
                <p className="ask-q">Carry what's still owed into this round?</p>
                <p className="muted">{carried.map((x) => `${x.member.name} ${money(x.amount)}`).join(' · ')}</p>
                <Segmented
                  label="Carry what's still owed into this round?"
                  value={carry ? 'yes' : 'no'}
                  onChange={(v) => setCarry(v === 'yes')}
                  options={[
                    { value: 'yes', label: 'Yes, carry it' },
                    { value: 'no', label: 'No' },
                  ]}
                />
              </div>
            )}
            {leaving.length > 0 && (
              <p className="muted" style={{ lineHeight: 1.45 }}>
                {leaving.map((x) => `${x.member.name} (${money(x.amount)})`).join(', ')}{' '}
                {leaving.length === 1 ? "isn't" : "aren't"} in this round, so it stays on last round's page.
              </p>
            )}
          </section>
        )}
      </main>
      <footer className="screen-footer">
        <Button onClick={create}>{from ? 'Start the new round' : 'Create group'}</Button>
      </footer>
    </div>
  )
}
