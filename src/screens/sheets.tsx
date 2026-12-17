import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, CircleAlert, Copy, Crown, Info, Link2, MessageCircle, MessageSquareText, Undo2 } from 'lucide-react'
import { Button, Card, Field, InfoRow, MoneyField, Notice, Segmented, Sheet, TextButton, toNumber } from '../components/ui'
import { useStore } from '../data/store'
import {
  allPaidOut,
  carriedOwed,
  phoneDigits,
  atDay,
  dateInput,
  dayMonth,
  firstName,
  isPaid,
  payers,
  money,
  owes,
  paidAmount,
  periodWord,
  smsLink,
  turnName,
  turnShort,
  turnTotals,
  uid,
  whatsappLink,
} from '../data/format'
import type { AppState, Group, Member, PayMethod } from '../data/types'
import './sheets.css'

/** Picks the right sheet for the path after /groups/:id/ */
export function GroupSheet({ group, turn, sheet, close }: { group: Group; turn: number; sheet: string; close: () => void }) {
  const parts = sheet.split('/')
  switch (parts[0]) {
    case 'pay-out':
      return <PayOutSheet group={group} turn={Number(parts[1]) || turn} current={turn} close={close} />
    case 'paid-out':
      return <PaidOutSheet group={group} turn={Number(parts[1]) || turn} current={turn} close={close} />
    case 'swap':
      return <SwapSheet group={group} turn={turn} pickedId={parts[1]} close={close} />
    case 'remind':
      return <RemindSheet group={group} turn={turn} close={close} />
    case 'part':
      return <PartPaymentSheet group={group} forTurn={Number(parts[1])} memberId={parts[2]} close={close} />
    case 'add-person':
      return <AddPersonSheet group={group} turn={turn} close={close} />
    case 'share':
      return <ShareSheet group={group} turn={turn} close={close} />
    default:
      return null
  }
}

function names(list: string[]): string {
  if (list.length <= 1) return list.join('')
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
}

/** 05 Pay out, and 33 Pay out with holder fee */
function PayOutSheet({ group: g, turn, current, close }: { group: Group; turn: number; current: number; close: () => void }) {
  const { dispatch } = useStore()
  const navigate = useNavigate()
  const late = turn < current
  const [today] = useState(() => dateInput(new Date()))
  const [date, setDate] = useState(today)
  const t = turnTotals(g, turn)
  const who = t.collector
  if (!who || g.payouts[turn]) return null
  const fee = Math.min(g.fee, t.collected)
  const gets = t.collected - fee
  const unpaid = payers(g, turn).filter((m) => !isPaid(g, turn, m)).map((m) => m.name)

  function payOut() {
    const at = late ? atDay(date) : new Date()
    dispatch({
      type: 'updateGroup',
      id: g.id,
      update: (x) => {
        const payouts = { ...x.payouts, [turn]: { amount: gets, fee, memberId: who!.id, at: at.toISOString() } }
        // The round is done once every turn has been paid out, whatever order they were paid in
        return { ...x, payouts, completedAt: allPaidOut(x, payouts) ? new Date().toISOString() : x.completedAt }
      },
      log: {
        kind: 'payout',
        text: late
          ? `You paid out ${money(gets)} to ${who!.name} for ${turnShort(g, turn)}, on ${dayMonth(at)}`
          : `You paid out ${money(gets)} to ${who!.name}`,
      },
    })
    navigate(`/groups/${g.id}/paid-out/${turn}`, { replace: true })
  }

  return (
    <Sheet title={late ? 'Pay out late' : 'Pay out'} onClose={close}>
      <div className="payout-hero">
        <p className="display payout-amount">{money(gets)}</p>
        <p className="muted">
          to {who.name}
          {late ? ` for ${turnName(g, turn)}` : ''}, {fee > 0 ? 'after your fee' : 'in hand now'}
        </p>
      </div>
      {late && (
        <div className="field">
          <label htmlFor="payout-date" className="field-label">
            When did you pay {firstName(who.name)}?
          </label>
          <div className="date-input">
            <input id="payout-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          </div>
          <p className="muted field-hint">If you already gave them the money, pick that day.</p>
        </div>
      )}
      <Card>
        <InfoRow label="Full pot" value={money(t.pot)} />
        <InfoRow label="Collected" value={money(t.collected)} tone="green" />
        {t.owed > 0 && <InfoRow label="Still owed" value={money(t.owed)} tone="red" />}
        {fee > 0 && (
          <>
            <InfoRow label="Holder fee (yours)" value={`– ${money(fee)}`} />
            <div className="info-rule" />
            <InfoRow label={<strong className="ink">{firstName(who.name)} gets</strong>} value={money(gets)} tone="green" />
          </>
        )}
      </Card>
      {unpaid.length > 0 && (
        <Notice tone="red" icon={<CircleAlert size={20} strokeWidth={2.25} aria-hidden />}>
          {names(unpaid)} {unpaid.length === 1 ? "hasn't" : "haven't"} paid. You can still pay out; what they owe stays on
          their names.
        </Notice>
      )}
      <Button onClick={payOut} disabled={gets <= 0}>
        Pay out {money(gets)} now
      </Button>
      <Button variant="secondary" onClick={close}>
        Not now
      </Button>
    </Sheet>
  )
}

/** 05b Paid out */
function PaidOutSheet({ group: g, turn, current, close }: { group: Group; turn: number; current: number; close: () => void }) {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const payout = g.payouts[turn]
  if (!payout) return null
  const who = g.members.find((m) => m.id === payout.memberId)
  // A late pay out for an earlier turn doesn't change who is next
  const next = turn >= current ? g.members[turn] : undefined
  const unpaid = payers(g, turn).filter((m) => !isPaid(g, turn, m))
  const owedSum = unpaid.reduce((s, m) => s + owes(g, turn, m), 0)

  const message =
    `${g.name}: ${who?.name} has collected ${money(payout.amount)} for ${turnName(g, turn)}.` +
    (next ? ` Next turn: ${next.name}, ${turnName(g, turn + 1)}.` : ' That was the last turn.') +
    ` — ${state.holderName}`

  function undoPayout() {
    dispatch({
      type: 'updateGroup',
      id: g.id,
      update: (x) => {
        const payouts = { ...x.payouts }
        delete payouts[turn]
        return { ...x, payouts, completedAt: undefined }
      },
      log: { kind: 'payout', text: `You undid the pay out to ${who?.name}` },
    })
    navigate(`/groups/${g.id}`, { replace: true })
  }

  return (
    <Sheet onClose={close}>
      <div className="paidout-hero">
        <span className="paidout-tick" aria-hidden>
          <Check size={30} strokeWidth={3} />
        </span>
        <h2 className="display paidout-title">Paid out {money(payout.amount)}</h2>
        <p className="muted">
          to {who?.name} · {turnName(g, turn)}
        </p>
      </div>
      {unpaid.length > 0 && (
        <Notice tone="red" icon={<CircleAlert size={20} strokeWidth={2.25} aria-hidden />}>
          {names(unpaid.map((m) => m.name))} still {unpaid.length === 1 ? 'owes' : 'owe'} {money(owedSum)}. It stays on
          their names.
        </Notice>
      )}
      {next && (
        <Notice tone="turn" icon={<Crown size={20} strokeWidth={2} aria-hidden />}>
          <strong>
            Next turn: {next.name} · {turnName(g, turn + 1)}
          </strong>
        </Notice>
      )}
      <a className="btn btn-primary" href={whatsappLink('', message)} target="_blank" rel="noreferrer">
        Tell the group on WhatsApp
      </a>
      <Button variant="secondary" onClick={close}>
        Done
      </Button>
      <TextButton className="center-link" onClick={undoPayout}>
        <Undo2 size={18} strokeWidth={2.5} aria-hidden />
        Undo pay out
      </TextButton>
    </Sheet>
  )
}

/** 06a Swap turns: who, then 06 Swap turns: with whom */
function SwapSheet({
  group: g,
  turn,
  pickedId,
  close,
}: {
  group: Group
  turn: number
  pickedId?: string
  close: () => void
}) {
  const { change } = useStore()
  const navigate = useNavigate()
  const [withId, setWithId] = useState<string | null>(null)
  const [reason, setReason] = useState<string>('Agreed by group')

  const startAt = g.payouts[turn] ? turn + 1 : turn + 1 // people after the current turn are still waiting
  const waiting = g.members.map((m, i) => ({ m, n: i + 1 })).filter(({ n }) => n >= startAt && !g.payouts[n])
  const done = g.members.slice(0, startAt - 1).map((m) => m.name)

  if (!pickedId) {
    return (
      <Sheet title="Swap turns" onClose={close}>
        <p className="sheet-label">Who wants to swap?</p>
        {waiting.length < 2 ? (
          <p className="muted">There aren't two people still waiting, so there's nobody to swap with.</p>
        ) : (
          <ul className="pick-list">
            {waiting.map(({ m, n }) => (
              <li key={m.id}>
                <button type="button" className="pick-row" onClick={() => navigate(`/groups/${g.id}/swap/${m.id}`)}>
                  <span className="display row-num">{n}</span>
                  <span className="pick-text">
                    <span className="display pick-name">{m.name}</span>
                    <span className="muted">{turnName(g, n)}</span>
                  </span>
                  <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {done.length > 0 && (
          <p className="lock-line">
            <Info size={18} strokeWidth={2.25} aria-hidden />
            <span>Only people still waiting can swap. {names(done)} {done.length === 1 ? 'has' : 'have'} had their turn or {done.length === 1 ? 'is' : 'are'} collecting now.</span>
          </p>
        )}
      </Sheet>
    )
  }

  const aIndex = g.members.findIndex((m) => m.id === pickedId)
  const a = g.members[aIndex]
  if (!a) return null
  const others = waiting.filter(({ m }) => m.id !== pickedId)
  const bIndex = g.members.findIndex((m) => m.id === withId)
  const b = g.members[bIndex]

  function confirm() {
    if (!b) return
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => {
          const members = [...x.members]
          ;[members[aIndex], members[bIndex]] = [members[bIndex], members[aIndex]]
          return { ...x, members }
        },
        log: {
          kind: 'swap',
          text: `You swapped turns: ${a.name} now ${turnShort(g, bIndex + 1)}, ${b.name} now ${turnShort(g, aIndex + 1)} · ${reason}`,
        },
      },
      'Turns swapped',
      'swap',
    )
    close()
  }

  return (
    <Sheet title="Swap turns" onClose={close} onBack={() => navigate(`/groups/${g.id}/swap`)}>
      <p className="sheet-label">
        {a.name} ({turnShort(g, aIndex + 1)}) swaps with:
      </p>
      <div className="pick-cards" role="radiogroup" aria-label={`Swap ${a.name} with`}>
        {others.map(({ m, n }) => {
          const on = m.id === withId
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              className={`pick-card ${on ? 'is-on' : ''}`}
              onClick={() => setWithId(m.id)}
            >
              <span className="display row-num">{n}</span>
              <span className="pick-text">
                <span className="display pick-name">{m.name}</span>
                <span className="muted">{turnName(g, n)}</span>
              </span>
              {on && (
                <span className="picked">
                  <Check size={18} strokeWidth={2.75} aria-hidden /> Picked
                </span>
              )}
            </button>
          )
        })}
      </div>
      {b && (
        <Card className="new-order">
          <strong>New order</strong>
          <div className="order-row">
            <span className="muted">{turnShort(g, Math.min(aIndex, bIndex) + 1)}</span>
            <span>→</span>
            <strong>{(aIndex < bIndex ? b : a).name}</strong>
          </div>
          <div className="order-row">
            <span className="muted">{turnShort(g, Math.max(aIndex, bIndex) + 1)}</span>
            <span>→</span>
            <strong>{(aIndex < bIndex ? a : b).name}</strong>
          </div>
        </Card>
      )}
      <p className="sheet-label muted">Reason (optional)</p>
      <div className="chips">
        {['Emergency', 'Agreed by group', 'Other'].map((r) => (
          <button
            key={r}
            type="button"
            className={`chip ${reason === r ? 'is-on' : ''}`}
            aria-pressed={reason === r}
            onClick={() => setReason(r)}
          >
            {r}
          </button>
        ))}
      </div>
      <Button onClick={confirm} disabled={!b}>
        Confirm swap
      </Button>
    </Sheet>
  )
}

/** 07 Remind people */
function RemindSheet({ group: g, turn, close }: { group: Group; turn: number; close: () => void }) {
  const { state, dispatch } = useStore()
  const owing: { m: Member; n: number; amount: number; turns: number[]; carried: number }[] = []
  for (const m of [...g.members, ...(g.left ?? [])]) {
    const turns: number[] = []
    let amount = carriedOwed(g, m.id)
    for (let t = 1; t <= turn; t++) {
      const o = owes(g, t, m)
      if (o > 0) {
        amount += o
        turns.push(t)
      }
    }
    if (amount > 0) owing.push({ m, n: g.members.indexOf(m) + 1, amount, turns, carried: carriedOwed(g, m.id) })
  }
  owing.sort((a, b) => (a.n || Infinity) - (b.n || Infinity))
  const [previewId, setPreviewId] = useState(owing[0]?.m.id)
  const preview = owing.find((o) => o.m.id === previewId) ?? owing[0]

  const forWhat = (o: (typeof owing)[number]) =>
    names([...(o.carried > 0 ? ['last round'] : []), ...o.turns.map((t) => turnShort(g, t))])
  const text = (o: (typeof owing)[number]) =>
    `Hello ${o.m.name}, a quick reminder for ${g.name}: your ${money(o.amount)} for ${forWhat(o)} is due. Thank you! — ${state.holderName || 'your ajo holder'}`

  function logReminder(o: (typeof owing)[number], how: string) {
    dispatch({ type: 'updateGroup', id: g.id, update: (x) => x, log: { kind: 'remind', text: `You reminded ${o.m.name} by ${how}` } })
  }

  return (
    <Sheet title="Remind people" onClose={close}>
      <p className="muted" style={{ lineHeight: 1.45 }}>
        Opens WhatsApp or SMS with the message ready. You just press send.
      </p>
      {owing.length === 0 ? (
        <Notice tone="green" icon={<Check size={20} strokeWidth={2.5} aria-hidden />}>
          Everyone has paid. Nobody needs a reminder.
        </Notice>
      ) : (
        <>
          <ul className="pick-list">
            {owing.map((o) => {
              const wa = o.m.whatsapp
              const href = wa ? whatsappLink(o.m.phone, text(o)) : smsLink(o.m.phone, text(o))
              return (
                <li key={o.m.id} className="remind-row" onFocus={() => setPreviewId(o.m.id)} onMouseEnter={() => setPreviewId(o.m.id)}>
                  <span className="display row-num">{o.n || '–'}</span>
                  <span className="pick-text">
                    <span className="display pick-name">{o.m.name}</span>
                    <strong className="tone-red">
                      {o.m.stoppedAt ? 'Stopped paying · ' : ''}Owes {money(o.amount)}
                    </strong>
                    {o.m.stoppedAt && o.m.backup?.phone && (
                      <a className="row-link" href={`tel:${phoneDigits(o.m.backup.phone)}`}>
                        Call backup: {o.m.backup.name || o.m.backup.phone}
                      </a>
                    )}
                  </span>
                  {o.m.phone ? (
                    <a
                      className="btn btn-small"
                      href={href}
                      target={wa ? '_blank' : undefined}
                      rel="noreferrer"
                      onClick={() => logReminder(o, wa ? 'WhatsApp' : 'SMS')}
                    >
                      {wa ? (
                        <MessageCircle size={18} strokeWidth={2.25} aria-hidden />
                      ) : (
                        <MessageSquareText size={18} strokeWidth={2.25} aria-hidden />
                      )}
                      {wa ? 'WhatsApp' : 'SMS'}
                    </a>
                  ) : (
                    <span className="muted no-phone">No phone</span>
                  )}
                </li>
              )
            })}
          </ul>
          {preview && (
            <div className="message-preview">
              <strong className="muted">Message preview</strong>
              <p className="message-bubble">{text(preview)}</p>
            </div>
          )}
        </>
      )}
      <Button variant="secondary" onClick={close}>
        Done
      </Button>
    </Sheet>
  )
}

/** 32 Part payment (also used for "Pay rest" and late payments for an earlier turn) */
function PartPaymentSheet({
  group: g,
  forTurn,
  memberId,
  close,
}: {
  group: Group
  forTurn: number
  memberId: string
  close: () => void
}) {
  const { change } = useStore()
  const m = g.members.find((x) => x.id === memberId)
  const already = m ? paidAmount(g, forTurn, m.id) : 0
  // If they were just marked fully paid, the holder is correcting that to a part payment
  const fullyMarked = already >= g.amount
  const base = fullyMarked ? 0 : already
  const due = g.amount - base
  const [value, setValue] = useState((base > 0 ? due : Math.round(g.amount / 2)).toLocaleString('en-NG'))
  const [method, setMethod] = useState<PayMethod>(g.payments[forTurn]?.[memberId]?.method ?? 'Cash')
  if (!m) return null
  const amount = toNumber(value)
  const left = Math.max(0, due - amount)
  const quick = [0.25, 0.5, 0.75].map((f) => Math.round((due * f) / 500) * 500).filter((v) => v > 0)
  const error = amount > due ? `That's more than ${money(due)}. Check the amount.` : undefined

  function save() {
    if (!m || amount <= 0 || error) return
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({
          ...x,
          payments: {
            ...x.payments,
            [forTurn]: { ...x.payments[forTurn], [m.id]: { amount: base + amount, method, at: new Date().toISOString() } },
          },
        }),
        log: {
          kind: 'paid',
          text: `You recorded ${money(amount)} from ${m.name} for ${turnShort(g, forTurn)} · ${method}${left > 0 ? ` · ${money(left)} still to pay` : ''}`,
        },
      },
      left > 0 ? `${money(amount)} saved for ${m.name}` : `${m.name} is paid`,
    )
    close()
  }

  return (
    <Sheet title={base > 0 ? 'Pay rest' : 'Part payment'} onClose={close}>
      <p className="muted">
        {m.name} · {turnShort(g, forTurn)} · owes {money(due)}
      </p>
      <MoneyField id="part-amount" label="Amount paid now" value={value} onChange={setValue} big error={error} />
      <div className="quick-amounts">
        {quick.map((q) => (
          <button
            key={q}
            type="button"
            className={`quick ${amount === q ? 'is-on' : ''}`}
            aria-pressed={amount === q}
            onClick={() => setValue(q.toLocaleString('en-NG'))}
          >
            {money(q)}
          </button>
        ))}
      </div>
      <Card>
        <InfoRow label="Still to pay after this" value={money(left)} tone={left > 0 ? 'red' : 'green'} />
      </Card>
      <p className="sheet-label">Paid by</p>
      <Segmented
        label="Paid by"
        value={method}
        onChange={setMethod}
        options={[
          { value: 'Cash', label: 'Cash' },
          { value: 'Transfer', label: 'Transfer' },
        ]}
      />
      <Button onClick={save} disabled={amount <= 0 || Boolean(error)}>
        Save {money(amount)} payment
      </Button>
    </Sheet>
  )
}

/** 10 Add person */
function AddPersonSheet({ group: g, turn, close }: { group: Group; turn: number; close: () => void }) {
  const { change } = useStore()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [wa, setWa] = useState<'yes' | 'no'>('yes')
  const [from, setFrom] = useState<'now' | 'start'>('now')
  const [tried, setTried] = useState(false)
  // Partway through a round, ask whether they pay the turns they missed
  const midway = turn > 1
  const joinedTurn = midway && from === 'now' ? turn : 1
  const missed = (joinedTurn === 1 ? turn - 1 : 0) * g.amount
  const n = g.members.length + 1
  const short = firstName(name || 'They')
  const newPot = g.amount * n
  const when = turnName({ ...g, members: [...g.members, { id: 'x', name, whatsapp: true }] }, n)

  function add() {
    setTried(true)
    if (!name.trim()) return
    const member: Member = {
      id: uid(),
      name: name.trim(),
      phone: phone.trim() || undefined,
      whatsapp: wa === 'yes',
      ...(joinedTurn > 1 ? { joinedTurn } : {}),
    }
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({ ...x, members: [...x.members, member] }),
        log: {
          kind: 'person',
          text: midway
            ? `You added ${member.name} as turn ${n} · ${joinedTurn > 1 ? `pays from ${turnShort(g, joinedTurn)}` : `pays the ${turn - 1} missed ${turn - 1 === 1 ? periodWord(g.frequency) : periodWord(g.frequency) + 's'} too`}`
            : `You added ${member.name} as turn ${n}`,
        },
      },
      `${firstName(member.name)} added as turn ${n}`,
    )
    close()
  }

  return (
    <Sheet title="Add person" onClose={close}>
      <Field
        id="add-name"
        label="Name"
        value={name}
        autoFocus
        autoComplete="off"
        placeholder="e.g. Funmi Adebayo"
        onChange={(e) => setName(e.target.value)}
        error={tried && !name.trim() ? 'Add their name' : undefined}
      />
      <Field
        id="add-phone"
        label="Phone number (optional)"
        type="tel"
        inputMode="tel"
        quiet
        placeholder="e.g. 0803 000 0000"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <p className="sheet-label">Has WhatsApp?</p>
      <Segmented
        label="Has WhatsApp?"
        value={wa}
        onChange={setWa}
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
      />
      {midway && (
        <>
          <p className="sheet-label">The round has already started. What do they pay?</p>
          <Segmented
            label="What do they pay?"
            value={from}
            onChange={setFrom}
            options={[
              { value: 'now', label: `From ${turnShort(g, turn)}` },
              { value: 'start', label: 'Missed turns too' },
            ]}
          />
          <p className="muted" style={{ lineHeight: 1.45 }}>
            {from === 'now'
              ? `${short} ${short === 'They' ? 'start' : 'starts'} paying from ${turnShort(g, turn)}. Earlier turns stay as they are.`
              : `${short} also ${short === 'They' ? 'owe' : 'owes'} ${money(missed)} for the ${turn - 1} earlier ${turn - 1 === 1 ? periodWord(g.frequency) : periodWord(g.frequency) + 's'}.`}
          </p>
        </>
      )}
      <Notice tone="turn" icon={<Crown size={20} strokeWidth={2} aria-hidden />} title={`${short} ${short === 'They' ? 'join' : 'joins'} as turn ${n} · ${when}`}>
        <span className="muted">
          The group runs one {periodWord(g.frequency)} longer, and each pot becomes {money(newPot)}.
        </span>
      </Notice>
      <Button onClick={add}>Add {name.trim() ? firstName(name) : 'person'}</Button>
    </Sheet>
  )
}

export function shareText(g: Group, turn: number): string {
  const t = turnTotals(g, turn)
  const lines = [
    `*${g.name} – ${turnName(g, turn)}*`,
    `${money(g.amount)} each · ${turn} of ${g.members.length}`,
    ...g.members.map((m, i) => {
      const p = paidAmount(g, turn, m.id)
      const s = p >= g.amount ? 'paid' : p > 0 ? `part paid (${money(p)})` : 'not paid yet'
      return `${i + 1}. ${m.name} – ${s}`
    }),
    `*Collected: ${money(t.collected)} of ${money(t.pot)}*`,
    `This ${periodWord(g.frequency)}'s turn: ${t.collector?.name ?? ''}`,
  ]
  return lines.join('\n')
}

/** 11 Share list */
function ShareSheet({ group: g, turn, close }: { group: Group; turn: number; close: () => void }) {
  const { dispatch, notify } = useStore()
  const navigate = useNavigate()
  const text = shareText(g, turn)
  const [head, sub, ...rest] = text.split('\n')

  function log(how: string) {
    dispatch({ type: 'updateGroup', id: g.id, update: (x) => x, log: { kind: 'share', text: `You shared the list ${how}` } })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text.replace(/\*/g, ''))
      notify('List copied', { icon: 'copy' })
      log('by copying it')
    } catch {
      notify("Couldn't copy. Press and hold the list to copy it.", { icon: 'copy' })
    }
  }

  return (
    <Sheet title="Share list" onClose={close}>
      <div className="message-preview">
        <div className="message-bubble share-bubble">
          <strong>{head.replace(/\*/g, '')}</strong>
          <span>{sub}</span>
          {rest.map((l, i) =>
            l.startsWith('*') ? <strong key={i}>{l.replace(/\*/g, '')}</strong> : <span key={i}>{l}</span>,
          )}
        </div>
      </div>
      <div className="share-actions">
        <a className="btn btn-primary" href={whatsappLink('', text)} target="_blank" rel="noreferrer" onClick={() => log('on WhatsApp')}>
          Send on WhatsApp
        </a>
        <Button variant="secondary" className="share-copy" onClick={copy}>
          <Copy size={20} strokeWidth={2.25} aria-hidden />
          Copy
        </Button>
      </div>
      <button type="button" className="link-card" onClick={() => navigate(`/groups/${g.id}/link`)}>
        <span className="icon-tile">
          <Link2 size={22} strokeWidth={2.25} aria-hidden />
        </span>
        <span className="link-row-text">
          <strong>Members' link</strong>
          <span className="muted">A view-only link for the group</span>
        </span>
        <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
      </button>
    </Sheet>
  )
}

export type { AppState }
