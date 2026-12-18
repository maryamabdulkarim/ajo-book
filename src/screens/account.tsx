import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Cloud, Type, CloudOff, Download, Eye, Globe, LogIn, LogOut, Mail, Shield, Smartphone, Trash2, Upload } from 'lucide-react'
import { Button, Card, Dialog, Field, LinkRow, RadioList, Segmented, Toggle, TopBar } from '../components/ui'
import { useStore } from '../data/store'
import { changeEmail, currentEmail, signOut, supabase } from '../data/backend'
import { makeBackup, mergeBackup, readBackup, saveBackup } from '../data/backup'
import { askForNotifications } from '../data/phoneReminders'
import type { Language, TextSize } from '../data/types'
import './account.css'

/** 22 Account, with 26 Delete all your records? */
export function Account() {
  const { state, dispatch, notify, change, sync, online } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState(state.holderName)
  const [deleting, setDeleting] = useState(false)
  const [phone, setPhone] = useState(state.holderPhone ?? '')

  // The email may have been changed by tapping a link on another phone
  useEffect(() => {
    if (!state.signedIn || !online) return
    void currentEmail().then((e) => {
      if (e && e !== state.email) dispatch({ type: 'set', patch: { email: e } })
    })
  }, [state.signedIn, state.email, online, dispatch])
  const [confirm, setConfirm] = useState(false)

  const fileRef = useRef<HTMLInputElement>(null)
  const hasRecords = state.groups.some((g) => !g.example)

  async function backup() {
    if (!hasRecords) return notify('No records to save yet. Add a group first.')
    const r = await saveBackup(makeBackup(state))
    if (r !== 'cancelled') {
      notify(r === 'shared' ? 'Backup file ready. Keep it somewhere safe.' : 'Backup file saved to Downloads', { icon: 'saved' })
      dispatch({ type: 'set', patch: { lastBackup: new Date().toISOString() } })
    }
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const r = readBackup(await file.text())
    if ('error' in r) return notify(r.error)
    change(
      { type: 'set', patch: { groups: mergeBackup(state.groups, r.groups) } },
      `${r.groups.length} ${r.groups.length === 1 ? 'group' : 'groups'} restored`,
      'undo',
    )
    navigate('/groups')
  }

  async function setReminders(v: boolean) {
    dispatch({ type: 'set', patch: { reminders: v } })
    if (!v) return
    const r = await askForNotifications()
    if (r === 'denied') notify('Phone notifications are blocked. Reminders will show when you open Ajo Book.')
  }

  function saveName() {
    if (name.trim() && name.trim() !== state.holderName) dispatch({ type: 'set', patch: { holderName: name.trim() } })
  }

  function savePhone() {
    if (phone.trim() !== (state.holderPhone ?? '')) dispatch({ type: 'set', patch: { holderPhone: phone.trim() || undefined } })
  }

  async function deleteAll() {
    if (state.signedIn && supabase) {
      // Delete on the server first, so nothing comes back on the next sync
      if (!online) {
        setConfirm(false)
        notify('No signal. Connect to the internet to delete your saved records.')
        return
      }
      setDeleting(true)
      const { error } = await supabase.rpc('delete_my_account')
      setDeleting(false)
      if (error) {
        setConfirm(false)
        notify("Couldn't delete your saved records just now. Try again in a minute.")
        return
      }
      await signOut()
      dispatch({ type: 'signedOut' })
    }
    dispatch({ type: 'deleteAll' })
    setConfirm(false)
    notify('All records deleted')
    navigate('/groups', { replace: true })
  }

  const saved =
    sync === 'saving' ? 'saving…' : sync === 'waiting' ? 'changes will save when you have signal' : 'records are saved'

  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar title="Account" onBack={() => navigate('/groups')} />

        <div className="account-who">
          <span className="account-initial display" aria-hidden>
            {(state.holderName.trim()[0] ?? '?').toUpperCase()}
          </span>
          <span className="account-who-text">
            <strong className="display account-who-name">{state.holderName || 'Your account'}</strong>
            {state.signedIn ? (
              <span className="account-who-status tone-green">
                <Cloud size={18} strokeWidth={2.25} aria-hidden /> Signed in
              </span>
            ) : (
              <span className="account-who-status muted">
                <CloudOff size={18} strokeWidth={2.25} aria-hidden /> On this phone only
              </span>
            )}
          </span>
        </div>

        {!state.signedIn && (
          <section className="account-save" aria-label="Keep your records safe">
            <strong>Keep your records safe</strong>
            <p>Sign in with your email. If this phone is lost or spoilt, your groups come back on a new one.</p>
            <Button onClick={() => navigate('/sign-in')}>
              <LogIn size={20} strokeWidth={2.25} aria-hidden /> Sign in
            </Button>
          </section>
        )}

        <h2 className="account-section">About you</h2>
        <Field id="a-name" label="Your name" quiet value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} hint="Members see this name on their link." />
        <Field
          id="a-phone"
          label="Your phone (optional)"
          quiet
          type="tel"
          inputMode="tel"
          placeholder="e.g. 0803 000 0000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          onBlur={savePhone}
          hint="So members can call or WhatsApp you from their link."
        />

        <h2 className="account-section">Your records</h2>
        <Card>
          {state.signedIn && (
            <>
              <div className="account-status">
                <Cloud size={22} strokeWidth={2} aria-hidden className="tone-green" />
                <span className="account-status-text">
                  <strong className="account-email">{state.email}</strong>
                  <span className="muted">Signed in · {saved}</span>
                </span>
              </div>
              <LinkRow
                icon={<Mail size={22} strokeWidth={2} aria-hidden />}
                title="Change email"
                sub="If it's wrong, or you use a new one"
                onClick={() => navigate('/account/email')}
              />
            </>
          )}
          <LinkRow
            icon={<Download size={22} strokeWidth={2} aria-hidden />}
            title="Save a backup file"
            sub={hasRecords ? 'Send it to yourself on WhatsApp or Drive, in case you lose this phone' : 'No records to save yet'}
            onClick={backup}
          />
          <LinkRow icon={<Upload size={22} strokeWidth={2} aria-hidden />} title="Restore from a backup file" sub="Bring your records onto this phone" onClick={() => fileRef.current?.click()} />
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
        </Card>

        <h2 className="account-section">This phone</h2>
        <Card>
          <div className="account-toggle">
            <Bell size={22} strokeWidth={2} aria-hidden className="link-row-icon" />
            <span className="account-status-text">
              <strong>Collection reminders</strong>
              <span className="muted">The day before and on the day, if anyone still owes. On your phone too, when the app is installed.</span>
            </span>
            <Toggle label="Collection reminders" on={state.reminders} onChange={setReminders} />
          </div>
          <LinkRow icon={<Globe size={22} strokeWidth={2} aria-hidden />} title="Language" sub={state.language} onClick={() => navigate('/account/language')} />
          <div className="account-text-size">
            <div className="account-toggle">
              <Type size={22} strokeWidth={2} aria-hidden className="link-row-icon" />
              <span className="account-status-text">
                <strong>Text size</strong>
                <span className="muted">Make all the words and amounts bigger.</span>
              </span>
            </div>
            <Segmented<TextSize>
              label="Text size"
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'big', label: 'Big' },
                { value: 'bigger', label: 'Bigger' },
              ]}
              value={state.textSize ?? 'normal'}
              onChange={(v) => dispatch({ type: 'set', patch: { textSize: v } })}
            />
          </div>
        </Card>

        <Card>
          <LinkRow tone="indigo" icon={<Shield size={22} strokeWidth={2} aria-hidden />} title="Privacy" onClick={() => navigate('/privacy')} />
          {state.signedIn && (
            <LinkRow
              tone="indigo"
              icon={<LogOut size={22} strokeWidth={2} aria-hidden />}
              title="Sign out"
              onClick={async () => {
                if (state.pending.length || state.deletedIds.length) {
                  notify('Some changes are not saved yet. Connect to the internet, then sign out.')
                  return
                }
                await signOut()
                dispatch({ type: 'signedOut' })
                notify('Signed out. Records stay on this phone.')
              }}
            />
          )}
        </Card>
        <div className="spacer" />
        <Button className="btn-danger-outline" onClick={() => setConfirm(true)} disabled={state.groups.length === 0}>
          <Trash2 size={20} strokeWidth={2.25} aria-hidden /> Delete all my records
        </Button>
        <p className="small-print">Removes every group from this phone and your account. This can't be undone.</p>
      </main>
      {confirm && (
        <Dialog
          icon={<Trash2 size={28} strokeWidth={2.25} />}
          title="Delete all your records?"
          confirm={deleting ? 'Deleting…' : 'Delete everything'}
          cancel="Cancel"
          onConfirm={deleteAll}
          onCancel={() => setConfirm(false)}
        >
          Every group will be removed from this phone and your account. Members' links will stop working. This can't be undone.
        </Dialog>
      )}
    </div>
  )
}

/** 21 Privacy */
export function Privacy() {
  const navigate = useNavigate()
  const items = [
    { Icon: Smartphone, title: 'Where records are kept', text: 'On this phone. If you sign in, a copy is saved so you can use another phone.' },
    { Icon: Eye, title: 'Who can see them', text: 'Only you. Members can only view what you allow through the group link.' },
    { Icon: Mail, title: 'Your email', text: 'Used only to send you a sign-in code. No adverts.' },
    { Icon: Shield, title: 'Phone numbers', text: 'Used to call or message people from your phone. Never shared or sold.' },
  ]
  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar title="Privacy" onBack={() => navigate(-1)} />
        <p className="privacy-lede">Ajo Book keeps your group records. It never holds or moves money.</p>
        <Card>
          {items.map(({ Icon, title, text }) => (
            <div key={title} className="privacy-item">
              <Icon size={22} strokeWidth={2} aria-hidden className="link-row-icon" />
              <span className="account-status-text">
                <strong>{title}</strong>
                <span className="muted">{text}</span>
              </span>
            </div>
          ))}
        </Card>
        <div className="spacer" />
        <p className="small-print">You can delete all your records any time from Account.</p>
      </main>
    </div>
  )
}

/** 36 Language */
export function LanguagePage() {
  const { state, dispatch, notify } = useStore()
  const navigate = useNavigate()
  const [lang, setLang] = useState<Language>(state.language)
  const testing = <span className="badge badge-muted">Being tested</span>
  return (
    <div className="screen">
      <main className="screen-body page">
        <TopBar title="Language" onBack={() => navigate('/account')} />
        <p className="muted">Choose the language for Ajo Book.</p>
        <RadioList
          label="Language"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'English', title: 'English' },
            { value: 'Yorùbá', title: 'Yorùbá', badge: testing },
            { value: 'Hausa', title: 'Hausa', badge: testing },
            { value: 'Pidgin', title: 'Pidgin', badge: testing },
          ]}
        />
        <p className="muted" style={{ lineHeight: 1.45 }}>
          Names, amounts and your records stay the same in every language.
        </p>
        <div className="spacer" />
        <Button
          onClick={() => {
            dispatch({ type: 'set', patch: { language: lang } })
            if (lang !== 'English') notify(`${lang} is being tested: collection-day screens and messages to members are translated, other screens stay in English.`)
            navigate('/account')
          }}
        >
          Save language
        </Button>
      </main>
    </div>
  )
}

/** Change the email used to sign in. Only for signed-in holders; email is never needed to use the app. */
export function EmailPage() {
  const { state, online } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState('')

  async function onSend(e: FormEvent) {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return setError('Check the email. It should look like you@example.com')
    if (clean === state.email) return setError('That is already your email.')
    if (!online) return setError('No signal. Connect to the internet to change your email.')
    setSending(true)
    const r = await changeEmail(clean)
    setSending(false)
    if (r.ok) return setSentTo(clean)
    if (r.taken) return setError('That email already has an Ajo Book account. Use a different one.')
    setError(r.reason === 'too_soon' ? 'A link was sent a moment ago. Wait a minute, then try again.' : "We couldn't send the link just now. Try again in a few minutes.")
  }

  if (!state.signedIn) {
    return (
      <div className="screen">
        <main className="screen-body page">
          <TopBar title="Change email" onBack={() => navigate('/account')} />
          <p>You're not signed in, so there's no email to change. You can use Ajo Book without one.</p>
        </main>
      </div>
    )
  }

  if (sentTo) {
    return (
      <div className="screen has-footer">
        <main className="screen-body page">
          <TopBar title="Check your email" onBack={() => navigate('/account')} />
          <p>
            We sent a link to <strong>{sentTo}</strong>. Open it on this phone and tap it to finish.
          </p>
          <p className="muted">
            You may also get a link at {state.email}. If you do, tap that one too. Until then you still sign in with {state.email}, and your
            records are safe.
          </p>
        </main>
        <footer className="screen-footer">
          <Button onClick={() => navigate('/account')}>Done</Button>
        </footer>
      </div>
    )
  }

  return (
    <form className="screen has-footer" onSubmit={onSend} noValidate>
      <main className="screen-body page">
        <TopBar title="Change email" onBack={() => navigate('/account')} />
        <p className="muted">Now: {state.email}</p>
        <Field
          id="new-email"
          label="New email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError('')
          }}
          error={error || undefined}
          hint="We'll send a link to this email. Your records stay the same."
        />
      </main>
      <footer className="screen-footer">
        <Button type="submit" disabled={sending}>
          {sending ? 'Sending…' : 'Send link'}
        </Button>
      </footer>
    </form>
  )
}
