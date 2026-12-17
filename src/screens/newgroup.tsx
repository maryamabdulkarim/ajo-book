import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Field, MoneyField, Notice, Segmented, TopBar, toNumber } from '../components/ui'
import { useStore } from '../data/store'
import { linkCode, money, turnDate, uid } from '../data/format'
import type { Frequency, Group } from '../data/types'
import './newgroup.css'

interface Draft {
  key: string
  name: string
  phone: string
  wa: 'yes' | 'no'
}

const blank = (): Draft => ({ key: uid(), name: '', phone: '', wa: 'yes' })

function todayInput() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 12 New group */
export function NewGroup() {
  const { dispatch } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [fee, setFee] = useState('')
  const [freq, setFreq] = useState<Frequency>('monthly')
  const [start, setStart] = useState(todayInput())
  const [people, setPeople] = useState<Draft[]>([blank(), blank()])
  const [tried, setTried] = useState(false)

  const n = people.length
  const amt = toNumber(amount)
  const [y, mo, d] = start.split('-').map(Number)
  const startDate = new Date(y, (mo || 1) - 1, d || 1)
  const preview = { startDate: startDate.toISOString(), frequency: freq } as Group
  const runFrom = freq === 'monthly' ? startDate.toLocaleDateString('en-GB', { month: 'long' }) : startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const endDate = turnDate(preview, n)
  const runTo = freq === 'monthly' ? endDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const per = freq === 'daily' ? 'day' : freq === 'weekly' ? 'week' : 'month'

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

  function create() {
    setTried(true)
    if (!ok) {
      // Take the holder to the first thing that needs fixing
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    const id = uid()
    const now = new Date().toISOString()
    dispatch({
      type: 'addGroup',
      group: {
        id,
        name: name.trim(),
        amount: amt,
        fee: toNumber(fee),
        frequency: freq,
        startDate: startDate.toISOString(),
        members: people.map((p) => ({ id: uid(), name: p.name.trim(), phone: p.phone.trim() || undefined, whatsapp: p.wa === 'yes' })),
        payments: {},
        payouts: {},
        history: [{ at: now, kind: 'create', text: `You created ${name.trim()}` }],
        link: { on: false, mode: 'own', code: linkCode(name) },
        createdAt: now,
      },
    })
    dispatch({ type: 'set', patch: { onboarded: true } })
    navigate(`/groups/${id}`, { replace: true })
  }

  return (
    <div className="screen has-footer">
      <main className="screen-body page new-group">
        <TopBar title="New group" onBack={() => navigate(-1)} />
        <Field id="g-name" label="Group name" quiet placeholder="e.g. Balogun Ajo" value={name} onChange={(e) => setName(e.target.value)} error={tried ? errors.name : undefined} />
        <MoneyField id="g-amount" label="Amount each person pays" value={amount} onChange={setAmount} error={tried ? errors.amount : undefined} />
        <div className="field">
          <MoneyField id="g-fee" label="Holder fee (optional)" value={fee} onChange={setFee} error={tried ? errors.fee : undefined} />
          <p className="muted field-hint">Taken from each pay out. Leave at 0 if you don't take a fee.</p>
        </div>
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
        </div>

        <h2 className="display section-title">People</h2>
        <p className="muted" style={{ marginTop: -8, lineHeight: 1.45 }}>
          Add them in turn order. Person 1 collects first. You can swap turns later.
        </p>
        {people.map((p, i) => (
          <div key={p.key} className="person-card">
            <div className="person-card-head">
              <h3 className="display person-card-title">Turn {i + 1}</h3>
              {n > 2 && (
                <button type="button" className="bar-link tone-red" onClick={() => setPeople((ps) => ps.filter((x) => x.key !== p.key))}>
                  <Trash2 size={18} strokeWidth={2.25} aria-hidden /> Remove
                </button>
              )}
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
      </main>
      <footer className="screen-footer">
        <Button onClick={create}>Create group</Button>
      </footer>
    </div>
  )
}

