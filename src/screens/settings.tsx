import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeftRight,
  Banknote,
  Check,
  Download,
  History,
  Link2,
  Lock,
  MessageSquareText,
  Pencil,
  Plus,
  Send,
  Share,
  Trash2,
  UserPlus,
  Settings as Gear,
} from 'lucide-react'
import { BackButton, Button, Card, Field, LinkRow, RadioList, Sheet, TopBar } from '../components/ui'
import { useGroup, useStore } from '../data/store'
import { csvFileName, groupCsv } from '../data/csv'
import { saveFile } from '../data/backup'
import {
  clock,
  currentTurn,
  dayMonth,
  longDate,
  money,
  paidAmount,
  periodWord,
  shortMonthYear,
  turnDate,
  turnName,
  turnTotals,
  whatsappLink,
} from '../data/format'
import type { ChangeKind, Group } from '../data/types'
import './settings.css'

/** 19 Group settings, with 24 Delete group? and 37 Download records */
export function GroupSettings() {
  const { id, '*': sheet = '' } = useParams()
  const group = useGroup(id)
  const { dispatch, notify, change } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState(group?.name ?? '')
  if (!group) {
    return (
      <div className="screen">
        <main className="screen-body">
          <BackButton onClick={() => navigate('/groups')} />
        </main>
      </div>
    )
  }
  const g = group
  const base = `/groups/${g.id}`

  function save() {
    if (!name.trim()) return
    if (name.trim() !== g.name) {
      dispatch({
        type: 'updateGroup',
        id: g.id,
        update: (x) => ({ ...x, name: name.trim() }),
        log: { kind: 'settings', text: `You renamed the group from ${g.name} to ${name.trim()}` },
      })
      notify('Changes saved')
    }
    navigate(base)
  }

  function remove() {
    navigate('/groups', { replace: true })
    change({ type: 'deleteGroup', id: g.id }, `${g.name} deleted`, 'undo')
  }

  return (
    <div className="screen has-footer">
      <main className="screen-body page">
        <TopBar title="Group settings" onBack={() => navigate(base)} />
        <Field id="s-name" label="Group name" quiet value={name} onChange={(e) => setName(e.target.value)} error={!name.trim() ? 'Add a name for the group' : undefined} />
        <Card>
          <LockedRow label="Amount" value={`${money(g.amount)} ${g.frequency}`} />
          <LockedRow label="First collection" value={longDate(g.startDate)} />
          <LockedRow label="Holder fee" value={g.fee > 0 ? money(g.fee) : 'None'} />
        </Card>
        <p className="muted" style={{ lineHeight: 1.45, marginTop: -4 }}>
          Amount and dates can't change during a round. Start a new round to change them.
        </p>
        <Card>
          <LinkRow
            icon={
              <span className="icon-tile">
                <Link2 size={22} strokeWidth={2.25} aria-hidden />
              </span>
            }
            title="Members' link"
            sub={g.link.on ? `On · view only · ${g.link.mode === 'own' ? 'own status' : 'whole list'}` : 'Off'}
            onClick={() => navigate(`${base}/link`)}
          />
        </Card>
        <Card>
          <LinkRow icon={<Download size={22} strokeWidth={2.25} aria-hidden />} title="Download records" sub="PDF or spreadsheet of payments and pay outs" onClick={() => navigate(`${base}/settings/download`)} />
          <LinkRow icon={<History size={22} strokeWidth={2.25} aria-hidden />} title="Change history" sub="Every change, with dates" onClick={() => navigate(`${base}/history`)} />
        </Card>
        <Button className="btn-danger-outline" onClick={remove}>
          <Trash2 size={20} strokeWidth={2.25} aria-hidden /> Delete group
        </Button>
        <p className="small-print">Deletes every record in this group. You can undo it for a few seconds after.</p>
      </main>
      <footer className="screen-footer">
        <Button onClick={save}>Save changes</Button>
      </footer>
      {sheet === 'download' && <DownloadSheet group={g} close={() => navigate(`${base}/settings`)} />}
    </div>
  )
}

function LockedRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="locked-row">
      <span className="locked-text">
        <span className="muted">{label}</span>
        <strong>{value}</strong>
      </span>
      <Lock size={20} strokeWidth={2} aria-label="Locked" className="muted" />
    </div>
  )
}

function DownloadSheet({ group: g, close }: { group: Group; close: () => void }) {
  const navigate = useNavigate()
  const { notify } = useStore()
  const turn = currentTurn(g)
  const [scope, setScope] = useState<'turn' | 'all'>('all')
  const from = shortMonthYear(turnDate(g, 1))
  const to = shortMonthYear(turnDate(g, g.members.length))

  const turns = scope === 'turn' ? [turn] : Array.from({ length: turn }, (_, i) => i + 1)
  const lines = recordLines(g, turns)

  async function spreadsheet() {
    const r = await saveFile(groupCsv(g, turns), csvFileName(g), 'text/csv')
    if (r === 'downloaded') notify('Spreadsheet saved to Downloads', { icon: 'saved' })
  }

  return (
    <Sheet title="Download records" onClose={close}>
      <p className="muted" style={{ lineHeight: 1.45 }}>
        A PDF you can print or send on WhatsApp, or a spreadsheet for Excel or Google Sheets.
      </p>
      <RadioList
        label="Which records"
        value={scope}
        onChange={setScope}
        options={[
          { value: 'turn', title: `This ${periodWord(g.frequency)}`, sub: turnName(g, turn) },
          { value: 'all', title: 'Whole round', sub: `${from} to ${to}` },
        ]}
      />
      <p className="muted" style={{ lineHeight: 1.45 }}>
        Includes every payment, pay out and turn swap, with dates.
      </p>
      <Button onClick={() => navigate(`/groups/${g.id}/records?scope=${scope}`)}>Download PDF</Button>
      <Button variant="secondary" onClick={spreadsheet}>
        Download spreadsheet
      </Button>
      <a className="btn btn-secondary" href={whatsappLink('', lines.join('\n'))} target="_blank" rel="noreferrer">
        Send on WhatsApp
      </a>
    </Sheet>
  )
}

function recordLines(g: Group, turns: number[]): string[] {
  const out = [`${g.name} records`]
  turns.forEach((t) => {
    const tt = turnTotals(g, t)
    out.push('', `${turnName(g, t)} – ${tt.collector?.name ?? ''}'s turn`)
    g.members.forEach((m) => {
      const p = g.payments[t]?.[m.id]
      out.push(`${m.name}: ${p ? `${money(p.amount)} · ${p.method} · ${dayMonth(p.at)}` : 'not paid'}`)
    })
    const po = g.payouts[t]
    out.push(po ? `Paid out ${money(po.amount)} on ${dayMonth(po.at)}` : `Collected ${money(tt.collected)} of ${money(tt.pot)}`)
  })
  return out
}

/** Printable records page: the phone's print dialog saves it as a PDF */
export function RecordsPrint() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const group = useGroup(id)
  const { state } = useStore()
  const navigate = useNavigate()

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        window.print()
      } catch {
        // Printing is blocked in some previews; the page still shows the records
      }
    }, 400)
    return () => window.clearTimeout(t)
  }, [])

  if (!group) return null
  const g = group
  const now = currentTurn(g)
  const turns = params.get('scope') === 'turn' ? [now] : Array.from({ length: now }, (_, i) => i + 1)
  const swaps = g.history.filter((h) => h.kind === 'swap')

  return (
    <div className="records">
      <div className="no-print records-bar">
        <BackButton onClick={() => navigate(`/groups/${g.id}/settings`)} />
        <Button variant="small" onClick={() => window.print()}>
          Save as PDF
        </Button>
      </div>
      <h1 className="display">{g.name}</h1>
      <p className="muted">
        {money(g.amount)} {g.frequency} · {g.members.length} people · kept by {state.holderName || 'the holder'} · printed{' '}
        {longDate(new Date())}
      </p>
      {turns.map((t) => {
        const tt = turnTotals(g, t)
        const po = g.payouts[t]
        return (
          <section key={t} className="records-turn">
            <h2 className="display">
              {turnName(g, t)} · {tt.collector?.name}'s turn
            </h2>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Paid</th>
                  <th>How</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {g.members.map((m, i) => {
                  const p = g.payments[t]?.[m.id]
                  return (
                    <tr key={m.id}>
                      <td>{i + 1}</td>
                      <td>{m.name}</td>
                      <td>{p ? money(paidAmount(g, t, m.id)) : 'Not paid'}</td>
                      <td>{p?.method ?? ''}</td>
                      <td>{p ? dayMonth(p.at) : ''}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p>
              <strong>Collected {money(tt.collected)} of {money(tt.pot)}.</strong>{' '}
              {po ? `Paid out ${money(po.amount)}${po.fee ? ` (fee ${money(po.fee)})` : ''} on ${longDate(po.at)}.` : 'Not paid out yet.'}
            </p>
          </section>
        )
      })}
      {swaps.length > 0 && (
        <section className="records-turn">
          <h2 className="display">Turn swaps</h2>
          {swaps.map((s, i) => (
            <p key={i}>
              {longDate(s.at)}: {s.text.replace(/^You /, '')}
            </p>
          ))}
        </section>
      )}
    </div>
  )
}

const kindIcon: Record<ChangeKind, typeof Check> = {
  create: Plus,
  paid: Banknote,
  unpaid: Check,
  edit: Pencil,
  payout: Send,
  swap: ArrowLeftRight,
  remind: MessageSquareText,
  share: Share,
  person: UserPlus,
  settings: Gear,
  link: Link2,
}

/** 38 Change history */
export function ChangeHistory() {
  const { id } = useParams()
  const group = useGroup(id)
  const navigate = useNavigate()
  if (!group) return null
  const g = group
  const today = new Date().toDateString()
  const days: { label: string; items: typeof g.history }[] = []
  g.history.forEach((h) => {
    const d = new Date(h.at)
    const label = d.toDateString() === today ? `Today · ${dayMonth(d)}` : dayMonth(d)
    const last = days[days.length - 1]
    if (last?.label === label) last.items.push(h)
    else days.push({ label, items: [h] })
  })

  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar title="Change history" onBack={() => navigate(-1)} />
        <p className="muted">Every change in {g.name}, newest first.</p>
        {days.map((d) => (
          <section key={d.label} className="history-day">
            <h2 className="history-day-label">{d.label}</h2>
            <ul className="change-list">
              {d.items.map((h, i) => {
                const Icon = kindIcon[h.kind] ?? Check
                return (
                  <li key={i} className="change-item">
                    <Icon size={20} strokeWidth={2.25} aria-hidden className="change-icon" />
                    <span className="change-text">
                      <strong>{h.text}</strong>
                      <span className="muted">{clock(h.at)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <p className="lock-line">
          <Lock size={18} strokeWidth={2.25} aria-hidden />
          <span>History can't be edited or deleted.</span>
        </p>
      </main>
    </div>
  )
}
