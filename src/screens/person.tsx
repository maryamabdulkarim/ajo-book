import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { CalendarPlus, Check, CircleAlert, History, MessageCircle, MessageSquareText, Pencil, Phone, Trash2, User, UserPlus, Users, UserX, Crown } from 'lucide-react'
import { BackButton, Button, Card, ChoiceRow, Dialog, Disclosure, Field, InfoRow, Notice, Segmented, Sheet, TopBar } from '../components/ui'
import { useGroup, useStore } from '../data/store'
import {
  currentTurn,
  firstName,
  uid,
  dayMonth,
  isPaid,
  owes,
  periodWord,
  personOwed,
  longDate,
  money,
  paidAmount,
  phoneDigits,
  smsLink,
  turnName,
  turnShort,
  whatsappLink,
} from '../data/format'
import type { Group, Member, PayMethod } from '../data/types'
import './person.css'

function useMember() {
  const { id, mid } = useParams()
  const group = useGroup(id)
  const member = group?.members.find((m) => m.id === mid)
  return { group, member, index: group?.members.findIndex((m) => m.id === mid) ?? -1 }
}

function Missing() {
  const navigate = useNavigate()
  return (
    <div className="screen">
      <main className="screen-body">
        <BackButton onClick={() => navigate(-1)} />
        <p style={{ marginTop: 24 }}>We couldn't find this person. They may have been removed.</p>
      </main>
    </div>
  )
}

/** 09 Person details, with 43 Edit payment as a sheet */
export function PersonDetails() {
  const { group, member, index } = useMember()
  const { '*': sheet = '' } = useParams()
  const { change } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const openMore = Boolean((location.state as { more?: boolean } | null)?.more)
  if (!group || !member) return <Missing />
  const g = group
  const m = member
  const turn = currentTurn(g)
  const theirTurn = index + 1
  const paidNow = g.payments[turn]?.[m.id]
  const full = isPaid(g, turn, m)
  const phone = phoneDigits(m.phone)
  const turnStatus = g.payouts[theirTurn] ? 'Collected' : theirTurn === turn ? 'Now' : theirTurn < turn ? 'Not paid out yet' : 'Waiting'
  const base = `/groups/${g.id}/people/${m.id}`
  const editTurn = sheet.startsWith('edit-payment/') ? Number(sheet.split('/')[1]) : 0
  const first = firstName(m.name)
  // Before their turn nobody has collected their money, so leaving is clean; after it, they can only stop paying
  const canRemove = theirTurn > turn && !g.payouts[theirTurn]

  function markNotPaid() {
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => {
          const forTurn = { ...x.payments[turn] }
          delete forTurn[m.id]
          return { ...x, payments: { ...x.payments, [turn]: forTurn } }
        },
        log: { kind: 'unpaid', text: `You marked ${m.name} not paid for ${turnShort(g, turn)}` },
      },
      `${m.name} marked not paid`,
      'undo',
    )
  }

  function markPaid() {
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({
          ...x,
          payments: {
            ...x.payments,
            [turn]: { ...x.payments[turn], [m.id]: { amount: x.amount, method: 'Cash', at: new Date().toISOString() } },
          },
        }),
        log: { kind: 'paid', text: `You marked ${m.name} paid · Cash` },
      },
      `${m.name} is paid`,
    )
  }

  const historyTurns = Array.from({ length: turn }, (_, i) => turn - i).filter((t) => t >= (m.joinedTurn ?? 1))
  const total = personOwed(g, m, turn)
  const backupPhone = phoneDigits(m.backup?.phone)

  // Double hand: the same person holds another turn at the end, and pays for both
  function addSecondHand() {
    const n = g.members.length + 1
    const hand: Member = {
      id: uid(),
      name: `${m.name} (2nd hand)`,
      phone: m.phone,
      whatsapp: m.whatsapp,
      ...(m.backup ? { backup: m.backup } : {}),
      ...(turn > 1 ? { joinedTurn: turn } : {}),
    }
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({ ...x, members: [...x.members, hand] }),
        log: { kind: 'person', text: `You gave ${m.name} another turn (second hand) as turn ${n}` },
      },
      `${firstName(m.name)} now has another turn: turn ${n}`,
    )
  }

  function setStopped(stopped: boolean) {
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({
          ...x,
          members: x.members.map((p) => {
            if (p.id !== m.id) return p
            const { stoppedAt: _, ...rest } = p
            return stopped ? { ...rest, stoppedAt: new Date().toISOString() } : rest
          }),
        }),
        log: {
          kind: 'person',
          text: stopped
            ? `You marked ${m.name} as stopped paying · owes ${money(total)}`
            : `You marked ${m.name} as paying again`,
        },
      },
      stopped ? `${m.name} marked as stopped paying` : `${m.name} is paying again`,
      'undo',
    )
  }

  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar
          title={m.name}
          onBack={() => navigate(`/groups/${g.id}`)}
          action={
            <button type="button" className="bar-link" onClick={() => navigate(`${base}/edit`)}>
              <Pencil size={18} strokeWidth={2.25} aria-hidden /> Edit
            </button>
          }
        />
        <span className={`status-chip ${full ? 'is-paid' : 'is-owes'}`}>
          {full ? <Check size={18} strokeWidth={2.75} aria-hidden /> : <CircleAlert size={18} strokeWidth={2.25} aria-hidden />}
          {full
            ? `Paid ${money(paidNow?.amount ?? g.amount)} for ${turnShort(g, turn)} · ${paidNow?.method}`
            : paidNow
              ? `Part paid for ${turnShort(g, turn)} · ${money(paidNow.amount)}`
              : `Not paid for ${turnShort(g, turn)}`}
        </span>
        {total > 0 && (
          <p className="money-hero">
            <span className="money-label">Owes in total</span>
            <span className="display money-big tone-red">{money(total)}</span>
          </p>
        )}
        {m.stoppedAt && (
          <Notice tone="red" icon={<UserX size={20} strokeWidth={2.25} aria-hidden />} title="Stopped paying">
            <span>
              Since {dayMonth(m.stoppedAt)}. {total > 0 ? `Owes ${money(total)} in total.` : 'Owes nothing right now.'}
            </span>
            {m.backup && backupPhone ? (
              <div className="contact-grid backup-actions">
                <a className="contact-btn" href={`tel:${backupPhone}`}>
                  <Phone size={22} strokeWidth={2.25} aria-hidden />
                  Call {m.backup.name || 'backup'}
                </a>
                <a className="contact-btn" href={smsLink(m.backup.phone, '')}>
                  <MessageSquareText size={22} strokeWidth={2.25} aria-hidden />
                  SMS {m.backup.name || 'backup'}
                </a>
              </div>
            ) : (
              <button type="button" className="row-link row-link-left" onClick={() => navigate(`${base}/edit`)}>
                Add a backup contact to call
              </button>
            )}
          </Notice>
        )}
        <Card>
          <InfoRow label="Phone" value={m.phone || 'Not added'} />
          <InfoRow label="Pays" value={`${money(g.amount)} ${g.frequency}`} />
          <InfoRow label="Their turn" value={`${turnName(g, theirTurn)} · ${turnStatus}`} />
          {m.backup && (
            <div className="backup-row">
              <span className="muted">Backup contact</span>
              <strong>
                {m.backup.name} · {m.backup.phone}
              </strong>
            </div>
          )}
        </Card>

        {phone && (
          <>
            <h2 className="display section-title">Contact</h2>
            <div className="contact-grid">
              <a className="contact-btn" href={`tel:${phone}`}>
                <Phone size={22} strokeWidth={2.25} aria-hidden />
                Call
              </a>
              {m.whatsapp && (
                <a className="contact-btn" href={whatsappLink(m.phone, '')} target="_blank" rel="noreferrer">
                  <MessageCircle size={22} strokeWidth={2.25} aria-hidden />
                  WhatsApp
                </a>
              )}
              <a className="contact-btn" href={smsLink(m.phone, '')}>
                <MessageSquareText size={22} strokeWidth={2.25} aria-hidden />
                SMS
              </a>
            </div>
          </>
        )}

        <h2 className="display section-title with-icon">
          <History size={24} strokeWidth={2.25} aria-hidden /> History
        </h2>
        <ul className="history-card">
          {historyTurns.map((t) => {
            const p = g.payments[t]?.[m.id]
            const ok = paidAmount(g, t, m.id) >= g.amount
            return (
              <li key={t} className="history-item">
                <span className={`history-dot ${ok ? 'is-paid' : 'is-owes'}`} aria-hidden>
                  {ok ? <Check size={18} strokeWidth={3} /> : <CircleAlert size={18} strokeWidth={2.5} />}
                </span>
                <div className="history-text">
                  <span className="display history-month">{turnName(g, t)}</span>
                  <span className={ok ? 'tone-green' : 'tone-red'}>
                    {p ? `${ok ? 'Paid in' : 'Part paid'} ${money(p.amount)} · ${p.method}` : 'Not paid yet'}
                  </span>
                </div>
                {p ? (
                  <button type="button" className="bar-link" onClick={() => navigate(`${base}/edit-payment/${t}`)}>
                    <Pencil size={18} strokeWidth={2.25} aria-hidden /> Edit
                  </button>
                ) : (
                  t !== turn && (
                    <button type="button" className="bar-link" onClick={() => navigate(`/groups/${g.id}/part/${t}/${m.id}`)}>
                      Record
                    </button>
                  )
                )}
              </li>
            )
          })}
        </ul>
        <div className="spacer" />
        {full ? (
          <Button variant="secondary" onClick={markNotPaid}>
            Mark {turnShort(g, turn)} as not paid
          </Button>
        ) : (
          <Button onClick={markPaid}>Mark {turnShort(g, turn)} paid</Button>
        )}
        {m.stoppedAt && (
          <Button variant="secondary" onClick={() => setStopped(false)}>
            They're paying again
          </Button>
        )}
        <Disclosure title="Something changed?" sub={`Paid ahead, another turn, leaving…`} defaultOpen={openMore}>
          <div className="choice-list">
            {full && turn < g.members.length && owes(g, turn + 1, m) > 0 && (
              <ChoiceRow
                icon={<CalendarPlus size={22} strokeWidth={2.25} aria-hidden />}
                title={`${first} paid ahead for ${turnShort(g, turn + 1)}`}
                sub="Record money given early"
                onClick={() => navigate(`/groups/${g.id}/part/${turn + 1}/${m.id}`)}
              />
            )}
            <ChoiceRow
              icon={<UserPlus size={22} strokeWidth={2.25} aria-hidden />}
              title={`${first} takes another turn`}
              sub="A second hand. They pay for both turns."
              onClick={addSecondHand}
            />
            <ChoiceRow
              icon={<Users size={22} strokeWidth={2.25} aria-hidden />}
              title="Two people share this turn"
              sub="A half hand. Each pays half."
              onClick={() => navigate(`${base}/edit`, { state: { more: true } })}
            />
            {canRemove && (
              <ChoiceRow
                tone="red"
                icon={<UserX size={22} strokeWidth={2.25} aria-hidden />}
                title={`${first} is leaving the group`}
                sub="Before their turn, so nobody is out of pocket"
                onClick={() => navigate(`${base}/edit`, { state: { remove: true } })}
              />
            )}
            {!canRemove && !m.stoppedAt && total > 0 && (
              <ChoiceRow
                tone="red"
                icon={<UserX size={22} strokeWidth={2.25} aria-hidden />}
                title={`${first} stopped paying`}
                sub="Keep what they owe in view, with their backup contact"
                onClick={() => setStopped(true)}
              />
            )}
          </div>
        </Disclosure>
      </main>
      {editTurn > 0 && <EditPaymentSheet group={g} member={m} turn={editTurn} close={() => navigate(base)} />}
    </div>
  )
}

/** 43 Edit payment */
function EditPaymentSheet({ group: g, member: m, turn, close }: { group: Group; member: Member; turn: number; close: () => void }) {
  const { change } = useStore()
  const p = g.payments[turn]?.[m.id]
  const toInput = (d: string) => {
    const x = new Date(d)
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
  }
  const [date, setDate] = useState(p ? toInput(p.at) : '')
  const [method, setMethod] = useState<PayMethod>(p?.method ?? 'Cash')
  if (!p) return null

  function save() {
    if (!p) return
    const changedDate = date !== toInput(p.at)
    const changedMethod = method !== p.method
    if (!changedDate && !changedMethod) return close()
    const [y, mo, d] = date.split('-').map(Number)
    const at = new Date(p.at)
    at.setFullYear(y, mo - 1, d)
    const bits = [
      changedDate ? `date: ${dayMonth(p.at)} → ${dayMonth(at)}` : '',
      changedMethod ? `method: ${p.method} → ${method}` : '',
    ].filter(Boolean)
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({
          ...x,
          payments: { ...x.payments, [turn]: { ...x.payments[turn], [m.id]: { ...p, at: at.toISOString(), method } } },
        }),
        log: { kind: 'edit', text: `You changed ${m.name}'s ${turnShort(g, turn)} payment ${bits.join(', ')}` },
      },
      changedDate ? 'Payment date changed' : `Changed to ${method}`,
    )
    close()
  }

  return (
    <Sheet title="Edit payment" onClose={close}>
      <p className="muted">
        {m.name} · {turnName(g, turn)} · {money(p.amount)}
      </p>
      <div className="field">
        <label htmlFor="paid-date" className="field-label">
          Date paid
        </label>
        <div className="date-input">
          <input id="paid-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <p className="muted">Was: {longDate(p.at)}</p>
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
      <Notice tone="cream" icon={<History size={20} strokeWidth={2.25} aria-hidden />}>
        This change will be saved in Change history with today's date.
      </Notice>
      <Button onClick={save}>Save changes</Button>
    </Sheet>
  )
}

/** 18 Edit person, with 25 Remove person? */
export function EditPerson() {
  const { group, member, index } = useMember()
  const { dispatch, notify, change } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState(member?.name ?? '')
  const [phone, setPhone] = useState(member?.phone ?? '')
  const [wa, setWa] = useState<'yes' | 'no'>(member?.whatsapp === false ? 'no' : 'yes')
  const [bName, setBName] = useState(member?.backup?.name ?? '')
  const [bPhone, setBPhone] = useState(member?.backup?.phone ?? '')
  const [pName, setPName] = useState(member?.partner?.name ?? '')
  const [pPhone, setPPhone] = useState(member?.partner?.phone ?? '')
  const [me, setMe] = useState(Boolean(member?.isHolder))
  const location = useLocation()
  const openMore = Boolean((location.state as { more?: boolean } | null)?.more)
  const [confirmRemove, setConfirmRemove] = useState(Boolean((location.state as { remove?: boolean } | null)?.remove))
  const [tried, setTried] = useState(false)
  if (!group || !member) return <Missing />
  const g = group
  const m = member
  const turn = currentTurn(g)
  const theirTurn = index + 1
  const canRemove = theirTurn > turn && !g.payouts[theirTurn]
  const back = `/groups/${g.id}/people/${m.id}`

  function save() {
    setTried(true)
    if (!name.trim()) return
    dispatch({
      type: 'updateGroup',
      id: g.id,
      update: (x) => ({
        ...x,
        members: x.members.map((p) =>
          p.id !== m.id
            ? me && p.isHolder
              ? { ...p, isHolder: undefined }
              : p
            : {
                ...p,
                name: name.trim(),
                phone: phone.trim() || undefined,
                whatsapp: wa === 'yes',
                backup: bName.trim() && bPhone.trim() ? { name: bName.trim(), phone: bPhone.trim() } : undefined,
                partner: pName.trim() ? { name: pName.trim(), phone: pPhone.trim() } : undefined,
                isHolder: me || undefined,
              },
        ),
      }),
      log: { kind: 'person', text: `You updated ${name.trim()}'s details` },
    })
    notify('Changes saved')
    navigate(back)
  }

  // Everyone after them moves up a turn
  const moves = g.members.slice(theirTurn).map((p, i) => ({ p, from: theirTurn + 1 + i, to: theirTurn + i }))
  const paidIn = Object.values(g.payments).reduce((s, byMember) => s + (byMember[m.id]?.amount ?? 0), 0)
  // If they've paid anything for this turn they still count for it; otherwise they stop from this turn
  const leftTurn = paidAmount(g, turn, m.id) > 0 ? turn + 1 : turn

  function remove() {
    change(
      {
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({
          ...x,
          members: x.members.filter((p) => p.id !== m.id),
          left: [...(x.left ?? []), { ...m, leftTurn, turn: theirTurn }],
        }),
        log: {
          kind: 'person',
          text: `You removed ${m.name} from the group${moves.length ? ` · ${moves.length} ${moves.length === 1 ? 'person' : 'people'} moved up a turn` : ''}`,
        },
      },
      `${m.name} removed`,
      'undo',
    )
    navigate(`/groups/${g.id}`, { replace: true })
  }

  return (
    <div className="screen has-footer">
      <main className="screen-body page">
        <TopBar title="Edit person" onBack={() => navigate(back)} />
        <Field id="p-name" label="Name" quiet value={name} onChange={(e) => setName(e.target.value)} error={tried && !name.trim() ? 'Add their name' : undefined} />
        <Field id="p-phone" label="Phone number" quiet type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <p className="sheet-label">Has WhatsApp?</p>
        <Segmented label="Has WhatsApp?" value={wa} onChange={setWa} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
        <Notice tone="turn" icon={<Crown size={20} strokeWidth={2} aria-hidden />} title={`Turn ${theirTurn} · ${turnName(g, theirTurn)}`}>
          <span className="muted">To change the order, use Swap turns on the group.</span>
        </Notice>
        <Disclosure
          title="More for this person"
          sub="Your own turn · two people share it · backup contact"
          defaultOpen={openMore || me || Boolean(pName || bName)}
        >
          <div className="ask">
            <p className="ask-q">Is this your own turn?</p>
            <p className="muted" style={{ lineHeight: 1.45, marginTop: -6 }}>
              If it's yours, you won't be sent reminders for it.
            </p>
            <Segmented label="Is this your own turn?" value={me ? 'yes' : 'no'} onChange={(v) => setMe(v === 'yes')} options={[{ value: 'yes', label: 'Yes, mine' }, { value: 'no', label: 'No' }]} />
          </div>
          <div className="backup-card">
            <p className="backup-head">
              <Users size={20} strokeWidth={2.25} aria-hidden /> <strong>Two people share this turn</strong>
            </p>
            <p className="muted" style={{ lineHeight: 1.45 }}>
              Some call it a half hand. Add the second person. They each pay {money(g.amount / 2)} and share the pot.
            </p>
            <Field id="h-name" label="Their name" quiet value={pName} onChange={(e) => setPName(e.target.value)} />
            <Field id="h-phone" label="Their phone" quiet type="tel" inputMode="tel" value={pPhone} onChange={(e) => setPPhone(e.target.value)} />
          </div>
          <div className="backup-card">
            <p className="backup-head">
              <User size={20} strokeWidth={2.25} aria-hidden /> <strong>Backup contact</strong>
            </p>
            <p className="muted" style={{ lineHeight: 1.45 }}>
              Someone to call if {name.trim() || 'this person'} can't be reached. Ask them first.
            </p>
            <Field id="b-name" label="Their name" quiet value={bName} onChange={(e) => setBName(e.target.value)} />
            <Field id="b-phone" label="Their phone" quiet type="tel" inputMode="tel" value={bPhone} onChange={(e) => setBPhone(e.target.value)} />
          </div>
        </Disclosure>
        <Button className="btn-danger-outline" onClick={() => setConfirmRemove(true)} disabled={!canRemove}>
          <Trash2 size={20} strokeWidth={2.25} aria-hidden /> Remove from group
        </Button>
        <p className="small-print">
          You can only remove someone before their turn. Their past payments stay in the records.
        </p>
      </main>
      <footer className="screen-footer">
        <Button onClick={save}>Save changes</Button>
      </footer>
      {confirmRemove && (
        <Dialog
          icon={<UserX size={28} strokeWidth={2.25} />}
          title={`Remove ${m.name}?`}
          confirm={`Remove ${m.name}`}
          cancel="Keep them"
          onConfirm={remove}
          onCancel={() => setConfirmRemove(false)}
        >
          {moves.length > 0 ? (
            <>
              They leave the turn order. {moves.length === 1 ? 'This person moves' : 'These people move'} up one {periodWord(g.frequency)}:
              <ul className="move-list">
                {moves.map(({ p, from, to }) => (
                  <li key={p.id}>
                    <strong>{p.name}</strong> · {turnShort(g, from)} → {turnShort(g, to)}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>They leave the turn order. Nobody else's date changes.</>
          )}
          {paidIn > 0
            ? ` They have paid in ${money(paidIn)} so far. That stays in the records, so settle it with them yourself.`
            : ' Their records stay in the group.'}
        </Dialog>
      )}
    </div>
  )
}
