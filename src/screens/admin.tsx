import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Ban,
  BookOpen,
  ChevronDown,
  ChevronRight,
  EyeOff,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { AppMark } from '../components/ui'
import './admin.css'

/**
 * Admin area (sign in, overview, holder details). There is no backend yet, so
 * every number and holder here is example data, and the page says so.
 */

type Holder = {
  id: string
  name: string
  email: string
  joined: string
  joinedDaysAgo: number
  groups: number
  completed: number
  lastActive: string
  signedIn: boolean
}

const HOLDERS: Holder[] = [
  { id: 'kemi', name: 'Mama Kemi', email: 'kemi@example.com', joined: '3 Dec 2026', joinedDaysAgo: 14, groups: 2, completed: 0, lastActive: 'Today', signedIn: true },
  { id: 'rukayat', name: 'Alhaja Rukayat', email: 'rukayat@example.com', joined: '2 Dec 2026', joinedDaysAgo: 15, groups: 5, completed: 1, lastActive: 'Today', signedIn: true },
  { id: 'chinedu', name: 'Chinedu Obi', email: 'chinedu@example.com', joined: '29 Nov 2026', joinedDaysAgo: 18, groups: 1, completed: 0, lastActive: '2 days ago', signedIn: true },
  { id: 'tola', name: 'Mama Tola', email: 'tola@example.com', joined: '27 Nov 2026', joinedDaysAgo: 20, groups: 3, completed: 1, lastActive: 'Yesterday', signedIn: true },
  { id: 'hauwa', name: 'Hauwa Bello', email: 'hauwa@example.com', joined: '20 Nov 2026', joinedDaysAgo: 27, groups: 50, completed: 12, lastActive: 'Today', signedIn: true },
  { id: 'esther', name: 'Esther John', email: 'esther@example.com', joined: '12 Nov 2026', joinedDaysAgo: 35, groups: 0, completed: 0, lastActive: '3 weeks ago', signedIn: true },
]

const WEEKS = [6, 9, 7, 11, 10, 13, 12, 14]

const RANGES = [
  { label: 'Joined: last 7 days', days: 7 },
  { label: 'Joined: last 30 days', days: 30 },
  { label: 'Joined: any time', days: Infinity },
]

/** Admin sign in, with the code step folded into the same card */
export function AdminSignIn() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!sent) {
      if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your work email, like name@example.com.')
      setError('')
      setSent(true)
      return
    }
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6 numbers from the email.')
    navigate('/admin/overview')
  }

  return (
    <div className="adm-signin-page">
      <form className="adm-signin" onSubmit={onSubmit} noValidate>
        <div className="adm-brand">
          <AppMark size={32} />
          <span className="display">Ajo Book</span>
          <span className="adm-tag">Admin</span>
        </div>
        <h1 className="display">Sign in to the admin area</h1>
        <p className="muted">
          {sent
            ? `We sent a 6-digit code to ${email}. Example mode: any 6 numbers work.`
            : 'Only approved admins. We’ll email you a 6-digit code to finish signing in.'}
        </p>
        {!sent ? (
          <label className="adm-field">
            <span>Work email</span>
            <span className="adm-input">
              <Mail size={18} aria-hidden />
              <input
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!error}
              />
            </span>
          </label>
        ) : (
          <label className="adm-field">
            <span>6-digit code</span>
            <span className="adm-input">
              <Lock size={18} aria-hidden />
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                aria-invalid={!!error}
                autoFocus
              />
            </span>
          </label>
        )}
        {error && (
          <p className="adm-error" role="alert">
            {error}
          </p>
        )}
        <button className="adm-btn adm-btn-primary" type="submit">
          {sent ? 'Sign in' : 'Send code'}
        </button>
        {sent && (
          <button type="button" className="adm-link" onClick={() => { setSent(false); setCode(''); setError('') }}>
            Use a different email
          </button>
        )}
        <p className="adm-small">
          <Lock size={16} aria-hidden /> Admin sign-ins are logged.
        </p>
      </form>
    </div>
  )
}

/** Overview dashboard, with the holder drawer on /admin/holders/:hid */
export function AdminDashboard() {
  const navigate = useNavigate()
  const { hid } = useParams()
  const [query, setQuery] = useState('')
  const [range, setRange] = useState(1)
  const [disabled, setDisabled] = useState<Record<string, boolean>>({})

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return HOLDERS.filter(
      (h) =>
        h.joinedDaysAgo <= RANGES[range].days &&
        (!q || h.name.toLowerCase().includes(q) || h.email.toLowerCase().includes(q)),
    )
  }, [query, range])

  const open = HOLDERS.find((h) => h.id === hid)
  const max = Math.max(...WEEKS)

  return (
    <div className="adm">
      <aside className="adm-side">
        <div className="adm-side-brand">
          <span className="adm-side-a display">
            a<i />
          </span>
          <span className="display">Ajo Book</span>
        </div>
        <nav className="adm-nav" aria-label="Admin">
          <button type="button" className="is-active" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <LayoutGrid size={20} aria-hidden /> Overview
          </button>
          <button
            type="button"
            onClick={() => document.getElementById('holders')?.scrollIntoView({ behavior: 'smooth' })}
          >
            <Users size={20} aria-hidden /> Holders
          </button>
        </nav>
        <button type="button" className="adm-signout" onClick={() => navigate('/admin')}>
          <LogOut size={20} aria-hidden /> Sign out
        </button>
      </aside>

      <main className="adm-main" aria-hidden={!!open || undefined}>
        <header className="adm-head">
          <div>
            <h1 className="display">Overview</h1>
            <p className="muted">Example data · updated today, 5:30 pm</p>
          </div>
          <span className="adm-who">
            <ShieldCheck size={20} aria-hidden /> Maryam · Owner
          </span>
        </header>

        <section className="adm-stats" aria-label="Totals">
          <Stat icon={<Users size={20} />} label="Holders" value="128" sub="+14 this week" />
          <Stat icon={<BookOpen size={20} />} label="Active groups" value="312" sub="46 completed" />
          <Stat icon={<Plus size={20} />} label="New sign-ups" value="14" sub="This week" />
          <Stat icon={<Link2 size={20} />} label="Use members’ link" value="41%" sub="of active groups" />
        </section>

        <div className="adm-row">
          <section className="adm-card adm-chart" aria-labelledby="chart-title">
            <h2 id="chart-title">New holders per week</h2>
            <div className="adm-bars" role="img" aria-label={`New holders per week, oldest first: ${WEEKS.join(', ')}`}>
              {WEEKS.map((n, i) => (
                <div key={i} className="adm-bar-col">
                  <span className="adm-bar-num">{n}</span>
                  <span
                    className={`adm-bar ${i === WEEKS.length - 1 ? 'is-now' : ''}`}
                    style={{ height: `${(n / max) * 140}px` }}
                  />
                </div>
              ))}
            </div>
            <div className="adm-bars-axis muted">
              <span>8 weeks ago</span>
              <span>This week</span>
            </div>
          </section>
          <section className="adm-cant" aria-labelledby="cant-title">
            <h2 id="cant-title">
              <EyeOff size={20} aria-hidden /> What admins can’t see
            </h2>
            <ul>
              <li><Lock size={18} aria-hidden /> Payment records and amounts</li>
              <li><Lock size={18} aria-hidden /> Members’ names and phone numbers</li>
              <li><Lock size={18} aria-hidden /> What members see on the group link</li>
            </ul>
            <p className="muted">This matches the promise in the app’s Privacy page.</p>
          </section>
        </div>

        <section className="adm-card adm-table-card" id="holders" aria-labelledby="holders-title">
          <div className="adm-table-head">
            <h2 id="holders-title" className="display">Holders</h2>
            <label className="adm-search">
              <Search size={18} aria-hidden />
              <input
                type="search"
                placeholder="Search name or email"
                aria-label="Search name or email"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="adm-select">
              <select value={range} onChange={(e) => setRange(Number(e.target.value))} aria-label="When they joined">
                {RANGES.map((r, i) => (
                  <option key={r.label} value={i}>{r.label}</option>
                ))}
              </select>
              <ChevronDown size={18} aria-hidden />
            </label>
          </div>
          <table className="adm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Joined</th>
                <th>Groups</th>
                <th>Last active</th>
                <th>Account</th>
                <th><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h) => (
                <tr key={h.id} onClick={() => navigate(`/admin/holders/${h.id}`)}>
                  <td><strong>{h.name}</strong></td>
                  <td className="muted">{h.email}</td>
                  <td>{h.joined}</td>
                  <td>{h.groups}</td>
                  <td>{h.lastActive}</td>
                  <td><AccountBadge h={h} disabled={!!disabled[h.id]} /></td>
                  <td>
                    <button
                      type="button"
                      className="adm-open"
                      aria-label={`Open ${h.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(`/admin/holders/${h.id}`)
                      }}
                    >
                      <ChevronRight size={20} aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted adm-empty">No holders match. Try another name or date range.</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="adm-pager">
            <span className="muted">1–{rows.length} of {query || range !== 1 ? rows.length : 128}</span>
            <button type="button" className="adm-btn adm-btn-secondary" disabled>Previous</button>
            <button type="button" className="adm-btn adm-btn-secondary" disabled>Next</button>
          </div>
        </section>
      </main>

      {open && (
        <HolderDrawer
          h={open}
          disabled={!!disabled[open.id]}
          onToggle={() => setDisabled((d) => ({ ...d, [open.id]: !d[open.id] }))}
          onClose={() => navigate('/admin/overview')}
        />
      )}
    </div>
  )
}

function Stat({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub: string }) {
  return (
    <div className="adm-card adm-stat">
      <span className="adm-stat-label">
        <span aria-hidden>{icon}</span> {label}
      </span>
      <span className="display adm-stat-value">{value}</span>
      <span className="muted">{sub}</span>
    </div>
  )
}

function AccountBadge({ h, disabled }: { h: Holder; disabled: boolean }) {
  if (disabled) return <span className="adm-badge adm-badge-red">Disabled</span>
  if (h.groups === 0) return <span className="adm-badge adm-badge-muted">No groups yet</span>
  return <span className="adm-badge adm-badge-green">{h.signedIn ? 'Signed in' : 'Not signed in'}</span>
}

/** Holder details (48:2050), a drawer from the right */
function HolderDrawer({
  h,
  disabled,
  onToggle,
  onClose,
}: {
  h: Holder
  disabled: boolean
  onToggle: () => void
  onClose: () => void
}) {
  return (
    <div className="adm-drawer-layer" role="dialog" aria-modal="true" aria-label={h.name}>
      <button type="button" className="adm-dim" aria-label="Close" onClick={onClose} />
      <div className="adm-drawer">
        <div className="adm-drawer-head">
          <h2 className="display">{h.name}</h2>
          <button type="button" className="adm-close" onClick={onClose} autoFocus>
            Close <X size={18} aria-hidden />
          </button>
        </div>
        <dl className="adm-facts">
          <div><dt>Email</dt><dd>{h.email}</dd></div>
          <div><dt>Joined</dt><dd>{h.joined}</dd></div>
          <div><dt>Groups</dt><dd>{h.groups} active · {h.completed} completed</dd></div>
          <div><dt>Last active</dt><dd>{h.lastActive === 'Today' ? 'Today, 6:05 pm' : h.lastActive}</dd></div>
          <div><dt>Account</dt><dd>{disabled ? 'Disabled' : 'Signed in · email verified'}</dd></div>
        </dl>
        <div className="adm-cant adm-cant-small">
          <h3>
            <EyeOff size={18} aria-hidden /> You can’t see their records
          </h3>
          <p>
            Payments, members and phone numbers stay private to {h.name}. To help, ask them to share their screen
            or send a Download records PDF.
          </p>
        </div>
        <a className="adm-btn adm-btn-primary" href={`mailto:${h.email}`}>
          <Mail size={20} aria-hidden /> Email {h.name}
        </a>
        <button type="button" className={`adm-btn ${disabled ? 'adm-btn-secondary' : 'adm-btn-danger'}`} onClick={onToggle}>
          <Ban size={20} aria-hidden /> {disabled ? 'Turn account back on' : 'Disable account'}
        </button>
        <p className="muted adm-drawer-note" role="status">
          {disabled
            ? `${h.name} can’t sign in now. Their records are kept.`
            : 'Disabling stops them signing in. Their records are kept until they ask to delete them.'}
        </p>
      </div>
    </div>
  )
}
