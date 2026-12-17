import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, CircleAlert, Clock, Crown, Eye, Link2, Link2Off, Lock, MessageCircle, Phone } from 'lucide-react'
import { AppMark, BackButton, Button, Dialog, Notice, RadioList, Toggle, TopBar } from '../components/ui'
import { useGroup, useStore } from '../data/store'
import { hasBackend, supabase } from '../data/backend'
import { fromLocalDay } from '../data/sync'
import {
  clock,
  currentTurn,
  isPaid,
  linkCode,
  money,
  owes,
  paidAmount,
  periodLabel,
  periodWord,
  phoneDigits,
  turnName,
  turnShort,
  turnTotals,
  whatsappLink,
} from '../data/format'
import type { Group, Member } from '../data/types'
import './link.css'

export function memberLinkUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}#/g/${code}`
}

/** 13 Members' link (on), 13b (off), 13c (whole list), 20 Turn off links? */
export function MembersLinkPage() {
  const { id } = useParams()
  const group = useGroup(id)
  const { dispatch, notify } = useStore()
  const navigate = useNavigate()
  const [confirmOff, setConfirmOff] = useState(false)
  if (!group) return null
  const g = group
  const on = g.link.on
  const url = memberLinkUrl(g.link.code)
  const noPhone = g.members.filter((m) => !(m.phone ?? '').replace(/\D/g, ''))
  const shown = url.replace(/^https?:\/\//, '')

  function setLink(patch: Partial<Group['link']>, text: string) {
    dispatch({ type: 'updateGroup', id: g.id, update: (x) => ({ ...x, link: { ...x.link, ...patch } }), log: { kind: 'link', text } })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      notify('Link copied', { icon: 'copy' })
    } catch {
      notify("Couldn't copy. Press and hold the link to copy it.", { icon: 'copy' })
    }
  }

  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar title="Members' link" onBack={() => navigate(-1)} />
        <p className="muted" style={{ lineHeight: 1.45 }}>
          One link for the whole group. Members can look, but they can't change anything.
        </p>
        <div className="link-panel">
          <div className="link-switch">
            <span className="icon-tile">{on ? <Link2 size={22} strokeWidth={2.25} aria-hidden /> : <Link2Off size={22} strokeWidth={2.25} aria-hidden />}</span>
            <span className="link-switch-text">
              <strong>Group link is {on ? 'on' : 'off'}</strong>
              <span className="muted">{on ? 'Anyone in the group can open it' : 'Nobody can open it right now'}</span>
            </span>
            <Toggle
              label="Group link"
              on={on}
              onChange={(v) => (v ? setLink({ on: true, code: linkCode(g.name) }, 'You turned the members\u2019 link on') : setConfirmOff(true))}
            />
          </div>
          <p className={`link-url ${on ? '' : 'is-off'}`}>
            <Link2 size={18} strokeWidth={2.25} aria-hidden />
            <span>{shown}</span>
          </p>
          <a
            className={`btn btn-primary ${on ? '' : 'is-disabled'}`}
            aria-disabled={!on}
            href={on ? whatsappLink('', `${g.name}: see who has paid and whose turn it is here (view only): ${url}`) : undefined}
            target="_blank"
            rel="noreferrer"
          >
            Share to WhatsApp group
          </a>
          <Button variant="secondary" onClick={copy} disabled={!on}>
            Copy link
          </Button>
        </div>
        {on ? (
          <div className="notice notice-green">
            <span className="notice-icon">
              <Lock size={20} strokeWidth={2.25} aria-hidden />
            </span>
            <span>View only. Only you can change records. Members can't edit anything.</span>
          </div>
        ) : (
          <div className="notice notice-cream">
            <span className="notice-icon">
              <Link2Off size={20} strokeWidth={2.25} aria-hidden />
            </span>
            <span>Anyone who opens the old link sees “This link is turned off”. Turning it on again makes a new link to share.</span>
          </div>
        )}
        <h2 className="display section-title">What members can see</h2>
        <RadioList
          label="What members can see"
          value={g.link.mode}
          disabled={!on}
          onChange={(mode) => setLink({ mode }, mode === 'own' ? 'You set the link to show only each person\u2019s own status' : 'You set the link to show the whole list')}
          options={[
            { value: 'own', title: 'Only their own status', sub: 'Each person taps their name and confirms with the last 4 digits of their phone. Recommended.' },
            { value: 'whole', title: 'The whole list', sub: 'Everyone sees who has paid and who hasn\u2019t.' },
          ]}
        />
        {on && g.link.mode === 'own' && noPhone.length > 0 && (
          <Notice tone="red" icon={<CircleAlert size={20} strokeWidth={2.25} aria-hidden />} title={`${noPhone.length === 1 ? '1 person' : `${noPhone.length} people`} can't open their status`}>
            <span>They have no phone number, so the link can't check it's them. Add their number:</span>
            <span className="no-phone-list">
              {noPhone.map((m) => (
                <button key={m.id} type="button" className="row-link row-link-left" onClick={() => navigate(`/groups/${g.id}/people/${m.id}/edit`)}>
                  Add {m.name}'s phone
                </button>
              ))}
            </span>
          </Notice>
        )}
        <button type="button" className="preview-link" disabled={!on} onClick={() => navigate(`/g/${g.link.code}?preview=1`)}>
          <Eye size={20} strokeWidth={2.25} aria-hidden /> Preview what members see
        </button>
      </main>
      {confirmOff && (
        <Dialog
          icon={<Link2Off size={28} strokeWidth={2.25} />}
          title="Turn off the group link?"
          confirm="Turn off links"
          cancel="Keep them on"
          onConfirm={() => {
            setLink({ on: false }, 'You turned the members\u2019 link off')
            setConfirmOff(false)
          }}
          onCancel={() => setConfirmOff(false)}
        >
          Members will see “This link is turned off”. Turning it on again makes a new link to share.
        </Dialog>
      )}
    </div>
  )
}

function useLinkGroup() {
  const { code } = useParams()
  const { state } = useStore()
  return state.groups.find((g) => g.link.code === code)
}

/** What a member sees at the bottom of every link screen */
function HolderFooter({ holder, phone }: { holder: string; phone?: string }) {
  const p = phoneDigits(phone)
  return (
    <div className="member-footer">
      <p className="lock-line">
        <Lock size={18} strokeWidth={2.25} aria-hidden />
        <span>Only {holder} can change these records.</span>
      </p>
      {p && (
        <div className="member-actions">
          <a className="btn btn-primary" href={whatsappLink(phone, '')} target="_blank" rel="noreferrer">
            <MessageCircle size={20} strokeWidth={2.25} aria-hidden /> WhatsApp {holder}
          </a>
          <a className="btn btn-secondary member-call" href={`tel:${p}`}>
            <Phone size={20} strokeWidth={2.25} aria-hidden /> Call
          </a>
        </div>
      )}
    </div>
  )
}

function ViewOnly() {
  return (
    <span className="view-only">
      <Lock size={18} strokeWidth={2.25} aria-hidden /> View only
    </span>
  )
}

function PreviewBar({ onDone }: { onDone: () => void }) {
  return (
    <div className="preview-bar">
      <Eye size={20} strokeWidth={2.25} aria-hidden />
      <strong>Preview: what members see</strong>
      <button type="button" onClick={onDone}>
        Done
      </button>
    </div>
  )
}

/** Member view: 14a choose your name, 14b confirm it is you, 14 own status, 34 whole list, 15 link turned off.
 *  14p / 34p are the same screens with the holder's preview bar on top. */
export function MemberView() {
  const local = useLinkGroup()
  const { code = '' } = useParams()
  const { state } = useStore()
  // On the holder's own phone, show their copy. Anywhere else, ask the server.
  if (local || !hasBackend) {
    return <MemberScreens g={local} holder={state.holderName || 'the holder'} holderPhone={state.holderPhone} />
  }
  return <ServerMemberView code={code} />
}

type Verify = (member: Member, last4: string) => Promise<'ok' | 'wrong' | 'too_many' | 'offline'>

function MemberScreens({
  g: start,
  holder,
  holderPhone,
  verify,
}: {
  g: Group | undefined
  holder: string
  holderPhone?: string
  /** Server check of the 4 digits; it also hands back that member's records */
  verify?: (member: Member, last4: string) => Promise<{ result: Awaited<ReturnType<Verify>>; group?: Group }>
}) {
  const [verified, setVerified] = useState<Group | undefined>(undefined)
  const g = verified ?? start
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const preview = params.get('preview') === '1'
  const [pickedId, setPickedId] = useState<string | null>(null)
  const [confirmedId, setConfirmedId] = useState<string | null>(null)
  const done = () => navigate(g ? `/groups/${g.id}/link` : '/groups')

  if (!g || !g.link.on) {
    return (
      <div className="screen member">
        <main className="screen-body page">
          <Brand />
          <div className="spacer" />
          <div className="turned-off">
            <span className="turned-off-icon" aria-hidden>
              <Link2Off size={32} strokeWidth={2.25} />
            </span>
            <h1 className="display turned-off-title">This link is turned off</h1>
            <p className="muted">The group holder has stopped sharing it. Ask them for a new link if you need one.</p>
          </div>
          <div className="spacer" />
          {holderPhone && (
            <a className="btn btn-primary" href={whatsappLink(holderPhone, '')} target="_blank" rel="noreferrer">
              <MessageCircle size={20} strokeWidth={2.25} aria-hidden /> Message the holder
            </a>
          )}
        </main>
      </div>
    )
  }

  const turn = currentTurn(g)
  const updated = g.history[0]?.at

  if (g.link.mode === 'whole') {
    const t = turnTotals(g, turn)
    const next = g.members[turn]
    return (
      <div className="screen member">
        {preview && <PreviewBar onDone={done} />}
        <main className="screen-body page">
          <div className="member-top">
            <Brand />
            <ViewOnly />
          </div>
          <div>
            <h1 className="display member-group">{g.name}</h1>
            <p className="muted">
              {turnName(g, turn)} · {periodLabel(g.frequency)} {turn} of {g.members.length}
            </p>
          </div>
          {t.collector && (
            <div className="notice notice-turn">
              <span className="notice-icon">
                <Crown size={22} strokeWidth={2} aria-hidden />
              </span>
              <span className="notice-body">
                <strong>
                  This {periodWord(g.frequency)}: {t.collector.name}
                </strong>
                <span className="muted">
                  Collects {money(t.pot)}
                  {next ? ` · Next: ${next.name}` : ''}
                </span>
              </span>
            </div>
          )}
          <div className="card">
            <div className="whole-head">
              <strong>Who has paid</strong>
              <strong className="muted">
                {t.paidCount} of {g.members.length}
              </strong>
            </div>
            {g.members.map((m) => {
              const ok = isPaid(g, turn, m)
              return (
                <div key={m.id} className="whole-row">
                  {ok ? <Check size={20} strokeWidth={2.5} aria-hidden className="tone-green" /> : <CircleAlert size={20} strokeWidth={2.25} aria-hidden className="tone-red" />}
                  <span className="whole-name">{m.name}</span>
                  <strong className={ok ? 'tone-green' : 'tone-red'}>{ok ? 'Paid' : 'Not paid yet'}</strong>
                </div>
              )
            })}
          </div>
          {updated && <Updated at={updated} />}
          <div className="spacer" />
          <HolderFooter holder={holder} phone={holderPhone} />
        </main>
      </div>
    )
  }

  const confirmed = g.members.find((m) => m.id === confirmedId)
  if (confirmed) {
    return (
      <div className="screen member">
        {preview && <PreviewBar onDone={done} />}
        <main className="screen-body page">
          <OwnStatus group={g} member={confirmed} turn={turn} holder={holder} onBack={() => { setConfirmedId(null); setPickedId(null); setVerified(undefined) }} />
          <div className="spacer" />
          <HolderFooter holder={holder} phone={holderPhone} />
        </main>
      </div>
    )
  }

  const picked = g.members.find((m) => m.id === pickedId)
  if (picked) {
    return (
      <div className="screen member has-footer">
        {preview && <PreviewBar onDone={done} />}
        <ConfirmDigits
          member={picked}
          holder={holder}
          preview={preview}
          onBack={() => setPickedId(null)}
          onOk={(group) => {
            if (group) setVerified(group)
            setConfirmedId(picked.id)
          }}
          verify={verify}
        />
      </div>
    )
  }

  return (
    <div className="screen member">
      {preview && <PreviewBar onDone={done} />}
      <main className="screen-body page">
        <div className="member-top">
          <Brand />
          <ViewOnly />
        </div>
        <div>
          <h1 className="display member-group">{g.name}</h1>
          <p className="muted">Tap your name to see your payments and your turn.</p>
        </div>
        <ul className="name-list">
          {g.members.map((m, i) => (
            <li key={m.id}>
              <button type="button" className="name-row" onClick={() => setPickedId(m.id)}>
                <span className="display row-num">{i + 1}</span>
                <span className="display name-row-name">{m.name}</span>
                <ChevronRight size={22} strokeWidth={2.25} aria-hidden className="link-row-chev" />
              </button>
            </li>
          ))}
        </ul>
        <div className="spacer" />
        <HolderFooter holder={holder} phone={holderPhone} />
      </main>
    </div>
  )
}

function Brand() {
  return (
    <span className="member-brand">
      <AppMark size={32} />
      <strong className="muted">Ajo Book</strong>
    </span>
  )
}

function Updated({ at }: { at: string }) {
  const d = new Date(at)
  const day = d.toDateString() === new Date().toDateString() ? 'today' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return (
    <p className="lock-line">
      <Clock size={18} strokeWidth={2.25} aria-hidden />
      <span>
        Updated {day}, {clock(at)}
      </span>
    </p>
  )
}

/** 14b Member: confirm it is you */
function ConfirmDigits({
  member,
  holder,
  preview,
  onBack,
  onOk,
  verify,
}: {
  member: Member
  holder: string
  preview: boolean
  onBack: () => void
  onOk: (group?: Group) => void
  verify?: (member: Member, last4: string) => Promise<{ result: 'ok' | 'wrong' | 'too_many' | 'offline'; group?: Group }>
}) {
  const [digits, setDigits] = useState(['', '', '', ''])
  const [wrong, setWrong] = useState(false)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const inputs = useRef<(HTMLInputElement | null)[]>([])
  const last4 = (member.phone ?? '').replace(/\D/g, '').slice(-4)
  const complete = digits.every(Boolean)

  async function check() {
    setProblem('')
    if (verify) {
      setBusy(true)
      const r = await verify(member, digits.join(''))
      setBusy(false)
      if (r.result === 'ok') return onOk(r.group)
      if (r.result === 'wrong') return setWrong(true)
      return setProblem(
        r.result === 'too_many'
          ? `Too many tries. Wait 15 minutes, or ask ${holder} to check your number.`
          : 'No signal. Connect to the internet and try again.',
      )
    }
    // In the holder's preview any 4 digits work, so the holder can see the next screen
    if (preview || (last4 && digits.join('') === last4)) onOk()
    else setWrong(true)
  }

  if (!preview && !member.phone) {
    return (
      <main className="screen-body page">
        <div className="member-top">
          <BackButton onClick={onBack} />
          <ViewOnly />
        </div>
        <div>
          <p className="muted">Is this you?</p>
          <h1 className="display member-group">{member.name}</h1>
        </div>
        <p style={{ lineHeight: 1.5 }}>
          {holder} hasn't added your phone number yet, so this page can't check that it's you. Ask {holder} to add it, then open
          this link again.
        </p>
      </main>
    )
  }

  return (
    <>
      <main className="screen-body page">
        <div className="member-top">
          <BackButton onClick={onBack} />
          <ViewOnly />
        </div>
        <div>
          <p className="muted">Is this you?</p>
          <h1 className="display member-group">{member.name}</h1>
        </div>
        <p className="sheet-label">Enter the last 4 digits of your phone number.</p>
        <div className="digit-row">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el
              }}
              className={`code-box display ${wrong ? 'is-wrong' : ''}`}
              inputMode="numeric"
              maxLength={1}
              aria-label={`Digit ${i + 1}`}
              autoFocus={i === 0}
              value={d}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(-1)
                const next = [...digits]
                next[i] = v
                setDigits(next)
                setWrong(false)
                if (v && i < 3) inputs.current[i + 1]?.focus()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus()
              }}
            />
          ))}
        </div>
        {problem ? (
          <p className="field-error" role="alert">
            {problem}
          </p>
        ) : wrong ? (
          <p className="field-error" role="alert">
            Those numbers don't match. Ask {holder} if your number has changed.
          </p>
        ) : (
          <p className="muted" style={{ lineHeight: 1.45 }}>
            This keeps your status private. Ask {holder} if your number has changed.
          </p>
        )}
      </main>
      <footer className="screen-footer">
        <Button onClick={check} disabled={!complete || busy}>
          {busy ? 'Checking…' : 'See my status'}
        </Button>
      </footer>
    </>
  )
}

/** 14 Member view: own status */
function OwnStatus({ group: g, member: m, turn, holder, onBack }: { group: Group; member: Member; turn: number; holder: string; onBack: () => void }) {
  const theirTurn = g.members.findIndex((x) => x.id === m.id) + 1
  const due = owes(g, turn, m)
  const paid = paidAmount(g, turn, m.id)
  const updated = g.history[0]?.at
  const past = Array.from({ length: turn - 1 }, (_, i) => turn - 1 - i)
  const collected = g.payouts[theirTurn]

  return (
    <>
      <div className="member-top">
        <BackButton onClick={onBack} label="Not you? Back" />
        <ViewOnly />
      </div>
      <div>
        <p className="muted">Hello,</p>
        <h1 className="display member-group">{m.name}</h1>
      </div>
      {due > 0 ? (
        <div className="own-card is-owes">
          <p className="own-title">
            <CircleAlert size={22} strokeWidth={2.25} aria-hidden />
            {turnShort(g, turn)}: {paid > 0 ? `part paid, ${money(due)} left` : 'not paid yet'}
          </p>
          <p className="display own-amount">{money(due)}</p>
          <p className="muted">Pay {holder} by cash or transfer. {holder} will mark it here.</p>
        </div>
      ) : (
        <div className="own-card is-paid">
          <p className="own-title tone-green">
            <Check size={22} strokeWidth={2.5} aria-hidden />
            {turnShort(g, turn)}: paid
          </p>
          <p className="display own-amount">{money(g.amount)}</p>
          <p className="muted">Thank you. {holder} has marked it.</p>
        </div>
      )}
      <div className="notice notice-turn">
        <span className="notice-icon">
          <Crown size={22} strokeWidth={2} aria-hidden />
        </span>
        <span className="notice-body">
          <strong>
            Your turn: {turnName(g, theirTurn)}
            {theirTurn === turn ? ' (now)' : ''}
          </strong>
          <span className="muted">{collected ? `You collected ${money(collected.amount)}` : `You collect ${money(g.amount * g.members.length - g.fee)}`}</span>
        </span>
      </div>
      {past.length > 0 && (
        <div className="card">
          <div className="whole-head">
            <strong>Your payments</strong>
          </div>
          {past.map((t) => {
            const ok = isPaid(g, t, m)
            return (
              <div key={t} className="whole-row">
                {ok ? <Check size={20} strokeWidth={2.5} aria-hidden className="tone-green" /> : <CircleAlert size={20} strokeWidth={2.25} aria-hidden className="tone-red" />}
                <span className="whole-name">{turnName(g, t)}</span>
                <strong className={ok ? 'tone-green' : 'tone-red'}>{ok ? 'Paid' : `Owes ${money(owes(g, t, m))}`}</strong>
              </div>
            )
          })}
        </div>
      )}
      {updated && <Updated at={updated} />}
    </>
  )
}

/** What link_group and link_status send back */
interface LinkReply {
  on: boolean
  group?: string
  holder?: string
  holder_phone?: string | null
  mode?: 'own' | 'whole'
  amount?: number
  fee?: number
  frequency?: Group['frequency']
  start?: string
  updated?: string
  people?: { id: string; name: string; turn: number; joined?: number | null; has_phone?: boolean | null }[]
  payments?: { turn: number; member: string; amount: number }[] | null
  payouts?: { turn: number; member: string; amount?: number | null }[] | null
}

/** Build just enough of a group for the member screens from what the server allows */
function linkGroup(code: string, r: LinkReply, own?: Pick<LinkReply, 'payments' | 'payouts'>): Group {
  const payments: Group['payments'] = {}
  for (const p of own?.payments ?? r.payments ?? []) (payments[p.turn] ??= {})[p.member] = { amount: p.amount, method: 'Cash', at: '' }
  const payouts: Group['payouts'] = {}
  for (const o of own?.payouts ?? r.payouts ?? []) payouts[o.turn] = { memberId: o.member, amount: o.amount ?? 0, fee: r.fee ?? 0, at: '' }
  return {
    id: code,
    name: r.group ?? '',
    amount: r.amount ?? 0,
    fee: r.fee ?? 0,
    frequency: r.frequency ?? 'monthly',
    startDate: fromLocalDay(r.start ?? '2026-01-01'),
    members: (r.people ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      whatsapp: false,
      // The server never sends phone numbers, only whether there is one; 'on file' stands in for it
      phone: p.has_phone === false ? undefined : 'on file',
      ...(p.joined && p.joined > 1 ? { joinedTurn: p.joined } : {}),
    })),
    payments,
    payouts,
    history: r.updated ? [{ at: r.updated, kind: 'edit', text: '' }] : [],
    link: { on: r.on, mode: r.mode ?? 'own', code },
    createdAt: '',
  }
}

/** A member opening the link on their own phone: everything comes from the server */
function ServerMemberView({ code }: { code: string }) {
  const [reply, setReply] = useState<LinkReply | null | 'loading' | 'offline'>('loading')

  useEffect(() => {
    let live = true
    async function load() {
      if (!navigator.onLine) return setReply('offline')
      const { data, error } = await supabase!.rpc('link_group', { code })
      if (!live) return
      if (error) return setReply('offline')
      setReply((data as LinkReply | null) ?? null)
    }
    load()
    window.addEventListener('online', load)
    return () => {
      live = false
      window.removeEventListener('online', load)
    }
  }, [code])

  if (reply === 'loading' || reply === 'offline') {
    return (
      <div className="screen member">
        <main className="screen-body page">
          <Brand />
          <div className="spacer" />
          <p className="muted" role="status" style={{ textAlign: 'center' }}>
            {reply === 'loading' ? 'Opening the group…' : 'No signal. This page will open when you are back online.'}
          </p>
          <div className="spacer" />
        </main>
      </div>
    )
  }

  const holder = reply?.holder || 'the holder'
  const holderPhone = reply?.holder_phone ?? undefined
  if (!reply || !reply.on) return <MemberScreens g={undefined} holder={holder} holderPhone={holderPhone} />

  const base = linkGroup(code, reply)
  const verify = async (member: Member, last4: string) => {
    if (!navigator.onLine) return { result: 'offline' as const }
    const { data, error } = await supabase!.rpc('link_status', { code, member: member.id, last4 })
    if (error) return { result: 'offline' as const }
    const r = data as { ok: boolean; reason?: string } & Pick<LinkReply, 'payments' | 'payouts'>
    if (r.ok) return { result: 'ok' as const, group: linkGroup(code, reply, r) }
    return { result: r.reason === 'too_many' ? ('too_many' as const) : ('wrong' as const) }
  }
  return <MemberScreens g={base} holder={holder} holderPhone={holderPhone} verify={verify} />
}
