import { buzz } from '../data/feel'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftRight, Check, ChevronRight, CircleAlert, Copy, Crown, Info, Link2, MessageCircle, MessageSquareText, Undo2, UserPlus } from 'lucide-react'
import { Button, Card, ChoiceRow, Field, InfoRow, MoneyField, Notice, RadioList, Segmented, Sheet, TextButton, toNumber } from '../components/ui'
import { useStore } from '../data/store'
import {
  thisTurn,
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
import { t as tr } from '../i18n'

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
      return <PartPaymentSheet group={group} forTurn={Number(parts[1])} current={turn} memberId={parts[2]} close={close} />
    case 'add-person':
      return <AddPersonSheet group={group} turn={turn} close={close} />
    case 'share':
      return <ShareSheet group={group} turn={turn} close={close} />
    case 'changes':
      return <ChangesSheet group={group} close={close} />
    default:
      return null
  }
}

/** One door for the rare things, so the group page only shows what happens every collection day */
function ChangesSheet({ group: g, close }: { group: Group; close: () => void }) {
  const navigate = useNavigate()
  return (
    <Sheet title={tr('Something changed?')} onClose={close}>
      <Card>
        <ChoiceRow
          icon={<UserPlus size={22} strokeWidth={2.25} aria-hidden />}
          title={tr('Someone new is joining')}
          sub={tr('Add them to the end of the turns')}
          onClick={() => navigate(`/groups/${g.id}/add-person`, { replace: true })}
        />
        <ChoiceRow
          icon={<ArrowLeftRight size={22} strokeWidth={2.25} aria-hidden />}
          title={tr('Swap turns')}
          sub={tr('Two people trade places')}
          onClick={() => navigate(`/groups/${g.id}/swap`, { replace: true })}
        />
      </Card>
      <p className="sheet-label">{tr('Or pick the person it is about')}</p>
      <p className="muted" style={{ lineHeight: 1.45, marginTop: -8 }}>
        {tr('Paid ahead, paid for an old turn, takes another turn, shares a turn, is leaving or stopped paying.')}
      </p>
      <Card>
        {g.members.map((m, i) => (
          <ChoiceRow
            key={m.id}
            icon={<span className="display row-num">{i + 1}</span>}
            title={m.name}
            onClick={() => navigate(`/groups/${g.id}/people/${m.id}`, { state: { more: true } })}
          />
        ))}
      </Card>
    </Sheet>
  )
}

/** A pay out answer: the amount big, the words under it */
function MoneyChoice({ amount, words }: { amount: number; words: string }) {
  return (
    <span className="money-choice">
      <span className="display money-choice-amount">{money(amount)}</span>
      <span>{words}</span>
    </span>
  )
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
  const [choice, setChoice] = useState<'collected' | 'cover' | 'own'>('collected')
  const t = turnTotals(g, turn)
  const who = t.collector
  if (!who || g.payouts[turn]) return null
  // The collector's own payment for this turn can come out of the pot they receive
  const ownOwed = owes(g, turn, who)
  // What others still owe, which the holder can choose to cover from her own pocket
  const othersOwed = t.owed - ownOwed
  /** What the holder hands over for each answer, after her fee */
  function amounts(c: typeof choice) {
    const own = c === 'own' && ownOwed > 0
    const covered = c === 'cover' && othersOwed > 0
    const worth = t.collected + (own ? ownOwed : 0) + (covered ? othersOwed : 0)
    const fee = Math.min(g.fee, worth)
    const gets = worth - fee
    return { own, covered, fee, gets, handOver: gets - (own ? ownOwed : 0) }
  }
  const { own: useOwn, covered: useCover, fee, gets, handOver } = amounts(choice)
  const first = firstName(who.name)
  const owedNames = payers(g, turn)
    .filter((m) => !isPaid(g, turn, m) && m.id !== who.id)
    .map((m) => m.name)

  function payOut() {
    const at = late ? atDay(date) : new Date()
    const notes = [
      useOwn ? `${money(ownOwed)} of it was ${who!.name}'s own share` : '',
      useCover ? `you covered ${money(othersOwed)} still owed` : '',
    ].filter(Boolean)
    dispatch({
      type: 'updateGroup',
      id: g.id,
      update: (x) => {
        const payouts = { ...x.payouts, [turn]: { amount: gets, fee, memberId: who!.id, at: at.toISOString() } }
        const payments = useOwn
          ? {
              ...x.payments,
              [turn]: { ...x.payments[turn], [who!.id]: { amount: x.amount, method: 'Cash' as const, at: at.toISOString() } },
            }
          : x.payments
        // The round is done once every turn has been paid out, whatever order they were paid in
        return { ...x, payments, payouts, completedAt: allPaidOut(x, payouts) ? new Date().toISOString() : x.completedAt }
      },
      log: {
        kind: 'payout',
        text:
          (late
            ? `You paid out ${money(gets)} to ${who!.name} for ${turnShort(g, turn)}, on ${dayMonth(at)}`
            : `You paid out ${money(gets)} to ${who!.name}`) + (notes.length ? ` · ${notes.join(', ')}` : ''),
      },
    })
    buzz('payout')
    navigate(`/groups/${g.id}/paid-out/${turn}`, { replace: true })
  }

  return (
    <Sheet title={late ? tr('Pay out late') : tr('Pay out')} onClose={close}>
      <div className="payout-hero">
        <p className="display payout-amount">{money(handOver)}</p>
        <p className="muted">
          to {who.name}
          {late ? ` for ${turnName(g, turn)}` : ''}
          {fee > 0 ? ', after your fee' : ''}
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
      {t.owed > 0 && (
        <div className="ask">
          <p className="ask-q">
            {owedNames.length > 0
              ? `${names(owedNames)} still ${owedNames.length === 1 ? 'owes' : 'owe'} ${money(othersOwed)}${ownOwed > 0 ? `, and ${first} hasn't paid their own ${money(ownOwed)}` : ''}.`
              : `${first} hasn't paid their own ${money(ownOwed)} this turn.`}{' '}
            What are you giving {first}?
          </p>
          <RadioList
            label={`What are you giving ${first}?`}
            value={choice}
            onChange={setChoice}
            options={[
              {
                value: 'collected' as const,
                title: <MoneyChoice amount={amounts('collected').handOver} words="what I've collected" />,
                sub: 'What people owe stays on their names.',
              },
              ...(othersOwed > 0
                ? [
                    {
                      value: 'cover' as const,
                      title: <MoneyChoice amount={amounts('cover').handOver} words="I'll cover the rest" />,
                      sub: 'You pay the full pot from your pocket. They then owe it to you.',
                    },
                  ]
                : []),
              ...(ownOwed > 0
                ? [
                    {
                      value: 'own' as const,
                      title: <MoneyChoice amount={amounts('own').handOver} words={`keep back ${first}'s own share`} />,
                      sub: `${money(ownOwed)} stays with you and counts as ${first}'s payment.`,
                    },
                  ]
                : []),
            ]}
          />
        </div>
      )}
      {fee > 0 && (
        <Card>
          <InfoRow label="Pot" value={money(gets + fee)} />
          <InfoRow label="Holder fee (yours)" value={`– ${money(fee)}`} />
          <div className="info-rule" />
          <InfoRow label={<strong className="ink">{first} gets</strong>} value={money(gets)} tone="green" />
        </Card>
      )}
      <Button onClick={payOut} disabled={gets <= 0}>
        {tr('Pay out {amount} now', { amount: money(handOver) })}
      </Button>
      <Button variant="secondary" onClick={close}>
        {tr('Not now')}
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
    `${g.name}: ${tr('{name} has collected {amount} for {date}.', { name: who?.name ?? '', amount: money(payout.amount), date: turnName(g, turn) })}` +
    (next ? ` ${tr('Next turn: {name}, {date}.', { name: next.name, date: turnName(g, turn + 1) })}` : ` ${tr('That was the last turn.')}`) +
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
        <p className="muted paidout-to">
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
        {tr('Tell the group on WhatsApp')}
      </a>
      <Button variant="secondary" onClick={close}>
        {tr('Done')}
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
  const [otherReason, setOtherReason] = useState('')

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
          text: `You swapped turns: ${a.name} now ${turnShort(g, bIndex + 1)}, ${b.name} now ${turnShort(g, aIndex + 1)} · ${reason === 'Other' ? otherReason.trim() || 'Other' : reason}`,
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
      {reason === 'Other' && (
        <Field
          id="swap-reason"
          label="What happened?"
          quiet
          autoFocus
          maxLength={80}
          placeholder="e.g. Travelling in March"
          value={otherReason}
          onChange={(e) => setOtherReason(e.target.value)}
        />
      )}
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
    // The holder doesn't remind herself
    if (m.isHolder) continue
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
    names([...(o.carried > 0 ? [tr('last round')] : []), ...o.turns.map((t) => turnShort(g, t))])
  const text = (o: (typeof owing)[number]) =>
    tr('Hello {name}, a quick reminder for {group}: your {amount} for {what} is due. Thank you! — {holder}', {
      name: o.m.name,
      group: g.name,
      amount: money(o.amount),
      what: forWhat(o),
      holder: state.holderName || 'your ajo holder',
    })

  function logReminder(o: (typeof owing)[number], how: string) {
    dispatch({ type: 'updateGroup', id: g.id, update: (x) => x, log: { kind: 'remind', text: `You reminded ${o.m.name} by ${how}` } })
  }

  return (
    <Sheet title={tr('Remind people')} onClose={close}>
      <p className="muted" style={{ lineHeight: 1.45 }}>
        {tr('Opens WhatsApp or SMS with the message ready. You just press send.')}
      </p>
      {owing.length === 0 ? (
        <Notice tone="green" icon={<Check size={20} strokeWidth={2.5} aria-hidden />}>
          {tr('Everyone has paid. Nobody needs a reminder.')}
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
                      {o.m.stoppedAt ? `${tr('Stopped paying')} · ` : ''}
                      {tr('Owes {amount}', { amount: money(o.amount) })}
                    </strong>
                    {o.m.partner?.phone && (
                      <a
                        className="row-link"
                        href={whatsappLink(o.m.partner.phone, text({ ...o, m: { ...o.m, name: o.m.partner.name } }))}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => logReminder({ ...o, m: { ...o.m, name: o.m.partner!.name } }, 'WhatsApp')}
                      >
                        Also remind {o.m.partner.name}
                      </a>
                    )}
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
              <strong className="muted">{tr('Message preview')}</strong>
              <p className="message-bubble">{text(preview)}</p>
            </div>
          )}
        </>
      )}
      <Button variant="secondary" onClick={close}>
        {tr('Done')}
      </Button>
    </Sheet>
  )
}

/** 32 Part payment (also used for "Pay rest" and late payments for an earlier turn) */
function PartPaymentSheet({
  group: g,
  forTurn,
  current,
  memberId,
  close,
}: {
  group: Group
  forTurn: number
  current: number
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
  const ahead = forTurn > current
  const [value, setValue] = useState((base > 0 || ahead ? due : Math.round(g.amount / 2)).toLocaleString('en-NG'))
  const [method, setMethod] = useState<PayMethod>(g.payments[forTurn]?.[memberId]?.method ?? 'Cash')
  const [today] = useState(() => dateInput(new Date()))
  const [date, setDate] = useState(today)
  if (!m) return null
  const amount = toNumber(value)
  const left = Math.max(0, due - amount)
  // Anything over what's due pays the next turns they still owe for
  const later = Array.from({ length: g.members.length - forTurn }, (_, i) => forTurn + 1 + i).filter((t) => owes(g, t, m) > 0)
  const room = later.reduce((s, t) => s + owes(g, t, m), 0)
  const extra = Math.max(0, amount - due)
  const spill: { t: number; amount: number }[] = []
  let rest = extra
  for (const t of later) {
    if (rest <= 0) break
    const take = Math.min(rest, owes(g, t, m))
    spill.push({ t, amount: take })
    rest -= take
  }
  const quick = ahead
    ? [due, due + g.amount].filter((v) => v <= due + room)
    : [0.25, 0.5, 0.75].map((f) => Math.round((due * f) / 500) * 500).filter((v) => v > 0)
  const error = amount > due + room ? `That's more than everything ${firstName(m.name)} still has to pay (${money(due + room)}). Check the amount.` : undefined

  function save() {
    if (!m || amount <= 0 || error) return
    const at = atDay(date).toISOString()
    const spillText = spill.map((x) => turnShort(g, x.t)).join(', ')
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => {
          const payments = {
            ...x.payments,
            [forTurn]: { ...x.payments[forTurn], [m.id]: { amount: base + Math.min(amount, due), method, at } },
          }
          for (const sp of spill) {
            const had = x.payments[sp.t]?.[m.id]?.amount ?? 0
            payments[sp.t] = { ...x.payments[sp.t], [m.id]: { amount: had + sp.amount, method, at } }
          }
          return { ...x, payments }
        },
        log: {
          kind: 'paid',
          text:
            `You recorded ${money(amount)} from ${m.name} for ${turnShort(g, forTurn)}${spill.length ? ` and ${spillText}` : ''} · ${method}` +
            (date !== today ? ` · paid ${dayMonth(at)}` : '') +
            (left > 0 ? ` · ${money(left)} still to pay` : ''),
        },
      },
      left > 0 ? `${money(amount)} saved for ${m.name}` : spill.length ? `${m.name} has paid ahead` : `${m.name} is paid`,
    )
    close()
  }

  return (
    <Sheet title={ahead ? 'Pay ahead' : base > 0 ? 'Pay rest' : 'Part payment'} onClose={close}>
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
        <InfoRow label={`Still to pay for ${turnShort(g, forTurn)}`} value={money(left)} tone={left > 0 ? 'red' : 'green'} />
        {spill.map((sp) => (
          <InfoRow key={sp.t} label={`Paid ahead for ${turnShort(g, sp.t)}`} value={money(sp.amount)} tone="green" />
        ))}
      </Card>
      <div className="field">
        <label htmlFor="part-date" className="field-label">
          Date paid
        </label>
        <div className="date-input">
          <input id="part-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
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
    `${tr('{amount} each', { amount: money(g.amount) })} · ${turn}/${g.members.length}`,
    ...g.members.map((m, i) => {
      const p = paidAmount(g, turn, m.id)
      const s = p >= g.amount ? tr('paid') : p > 0 ? tr('part paid ({amount})', { amount: money(p) }) : tr('not paid yet')
      return `${i + 1}. ${m.name}${m.partner ? ` & ${m.partner.name}` : ''} – ${s}`
    }),
    `*${tr('Collected: {collected} of {pot}', { collected: money(t.collected), pot: money(t.pot) })}*`,
    tr(`${thisTurn(g)}: {name}`, { name: t.collector?.name ?? '' }),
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
    <Sheet title={tr('Share list')} onClose={close}>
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
          {tr('Send on WhatsApp')}
        </a>
        <Button variant="secondary" className="share-copy" onClick={copy}>
          <Copy size={20} strokeWidth={2.25} aria-hidden />
          {tr('Copy')}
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
