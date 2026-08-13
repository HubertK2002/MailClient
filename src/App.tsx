import { useState } from 'react'
import { useQuery, gql } from 'urql'
import Login from './Login'
import { getToken, clearToken } from './auth'
import './App.css'

// --- Typy ---
type Attachment = {
  id: string
  filename: string
  contentType: string | null
  size: number | null
  downloadUrl: string | null
}

type EmailListItem = {
  id: string
  from: string
  subject: string | null
  receivedAt: string
  attachments: { id: string }[]
}

type EmailDetail = {
  id: string
  from: string
  to: string[]
  subject: string | null
  receivedAt: string
  fetchStatus: string
  htmlBody: string | null
  textBody: string | null
  attachments: Attachment[]
}

type Mailbox = {
  label: string
  address: string
}

// Aktywna skrzynka: wszystkie / konkretny adres / pozostałe.
type ActiveTab =
  | { type: 'all' }
  | { type: 'address'; address: string }
  | { type: 'others' }

// --- Zapytania GraphQL ---
const EMAILS_QUERY = gql`
  query Emails($search: String, $recipient: String, $recipientNotIn: [String!]) {
    emails(
      first: 50
      search: $search
      recipient: $recipient
      recipientNotIn: $recipientNotIn
    ) {
      data {
        id
        from
        subject
        receivedAt
        attachments {
          id
        }
      }
    }
  }
`

const MAILBOXES_QUERY = gql`
  query Mailboxes {
    mailboxes {
      label
      address
    }
  }
`

const EMAIL_QUERY = gql`
  query Email($id: ID!) {
    email(id: $id) {
      id
      from
      to
      subject
      receivedAt
      fetchStatus
      htmlBody
      textBody
      attachments {
        id
        filename
        contentType
        size
        downloadUrl
      }
    }
  }
`

function formatDate(value: string): string {
  const d = new Date(value.replace(' ', 'T'))
  return isNaN(d.getTime()) ? value : d.toLocaleString()
}

function sameTab(a: ActiveTab, b: ActiveTab): boolean {
  if (a.type !== b.type) return false
  if (a.type === 'address' && b.type === 'address') return a.address === b.address
  return true
}

// --- Pionowe, zwijane menu skrzynek (lewa kolumna) ---
function MailboxNav({
  mailboxes,
  active,
  onSelect,
  collapsed,
  onToggle,
  onLogout,
}: {
  mailboxes: Mailbox[]
  active: ActiveTab
  onSelect: (tab: ActiveTab) => void
  collapsed: boolean
  onToggle: () => void
  onLogout: () => void
}) {
  const item = (tab: ActiveTab, badge: string, label: string) => (
    <button
      key={label}
      title={collapsed ? label : undefined}
      className={sameTab(active, tab) ? 'nav-item active' : 'nav-item'}
      onClick={() => onSelect(tab)}
    >
      <span className="nav-badge">{badge}</span>
      {!collapsed && <span className="nav-label">{label}</span>}
    </button>
  )

  return (
    <nav className={collapsed ? 'nav collapsed' : 'nav'}>
      <button
        type="button"
        className="nav-toggle"
        onClick={onToggle}
        title={collapsed ? 'Rozwiń menu' : 'Zwiń menu'}
      >
        {collapsed ? '☰' : '«'}
      </button>

      <div className="nav-items">
        {item({ type: 'all' }, '📥', 'Wszystkie')}
        {mailboxes.map((m) =>
          item(
            { type: 'address', address: m.address },
            m.label.charAt(0).toUpperCase(),
            m.label,
          ),
        )}
        {item({ type: 'others' }, '📂', 'Pozostałe')}
      </div>

      <button type="button" className="nav-logout" onClick={onLogout} title="Wyloguj">
        <span className="nav-badge">⎋</span>
        {!collapsed && <span className="nav-label">Wyloguj</span>}
      </button>
    </nav>
  )
}

function EmailList({
  title,
  activeTab,
  allAddresses,
  selectedId,
  onSelect,
}: {
  title: string
  activeTab: ActiveTab
  allAddresses: string[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const [search, setSearch] = useState('')

  const [result] = useQuery<{ emails: { data: EmailListItem[] } }>({
    query: EMAILS_QUERY,
    variables: {
      search: search || null,
      recipient: activeTab.type === 'address' ? activeTab.address : null,
      recipientNotIn: activeTab.type === 'others' ? allAddresses : null,
    },
  })

  const { data, fetching, error } = result

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h1>{title}</h1>
        <input
          className="search"
          type="search"
          placeholder="Szukaj…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {fetching && <p className="muted pad">Ładowanie…</p>}
      {error && <p className="error pad">Błąd: {error.message}</p>}

      <ul className="list">
        {data?.emails.data.map((email) => (
          <li
            key={email.id}
            className={email.id === selectedId ? 'item active' : 'item'}
            onClick={() => onSelect(email.id)}
          >
            <div className="item-top">
              <span className="from">{email.from}</span>
              <span className="date">{formatDate(email.receivedAt)}</span>
            </div>
            <div className="subject">
              {email.subject || '(bez tematu)'}
              {email.attachments.length > 0 && (
                <span className="clip" title="Załączniki">
                  {' '}
                  📎{email.attachments.length}
                </span>
              )}
            </div>
          </li>
        ))}
        {data && data.emails.data.length === 0 && (
          <li className="muted item">Brak maili.</li>
        )}
      </ul>
    </aside>
  )
}

function EmailView({ id }: { id: string }) {
  const [result] = useQuery<{ email: EmailDetail | null }>({
    query: EMAIL_QUERY,
    variables: { id },
  })

  const { data, fetching, error } = result
  const email = data?.email

  if (fetching) return <p className="muted pad">Wczytywanie treści…</p>
  if (error) return <p className="error pad">Błąd: {error.message}</p>
  if (!email) return <p className="muted pad">Nie znaleziono maila.</p>

  return (
    <section className="reader">
      <header className="reader-head">
        <h2>{email.subject || '(bez tematu)'}</h2>
        <div className="meta">
          <div>
            <strong>Od:</strong> {email.from}
          </div>
          <div>
            <strong>Do:</strong> {email.to.join(', ')}
          </div>
          <div className="muted">{formatDate(email.receivedAt)}</div>
        </div>

        {email.attachments.length > 0 && (
          <div className="attachments">
            {email.attachments.map((a) => (
              <a
                key={a.id}
                className="attachment"
                href={a.downloadUrl ?? '#'}
                target="_blank"
                rel="noreferrer"
              >
                📎 {a.filename}
                {a.size ? ` (${Math.round(a.size / 1024)} KB)` : ''}
              </a>
            ))}
          </div>
        )}
      </header>

      {email.fetchStatus === 'failed' && !email.htmlBody && !email.textBody && (
        <p className="error pad">
          Nie udało się pobrać treści tego maila (mógł zostać usunięty z Resenda
          lub minęło 30 dni od odebrania).
        </p>
      )}

      {/* Treść maila renderujemy w izolowanym iframe (sandbox bez skryptów),
          żeby HTML z obcego maila nie mógł wykonać JS ani dobrać się do aplikacji. */}
      {email.htmlBody ? (
        <iframe
          className="body-frame"
          sandbox=""
          title="Treść maila"
          srcDoc={email.htmlBody}
        />
      ) : (
        <pre className="body-text">{email.textBody || '(pusta treść)'}</pre>
      )}
    </section>
  )
}

const NAV_COLLAPSED_KEY = 'nav_collapsed'

function App() {
  const [authed, setAuthed] = useState<boolean>(() => !!getToken())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<ActiveTab>({ type: 'all' })
  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem(NAV_COLLAPSED_KEY) === '1',
  )

  const [mbResult] = useQuery<{ mailboxes: Mailbox[] }>({
    query: MAILBOXES_QUERY,
    pause: !authed,
  })
  const mailboxes = mbResult.data?.mailboxes ?? []
  const allAddresses = mailboxes.map((m) => m.address)

  if (!authed) {
    return <Login onLoggedIn={() => setAuthed(true)} />
  }

  const logout = () => {
    clearToken()
    setSelectedId(null)
    setAuthed(false)
  }

  const toggleNav = () => {
    setCollapsed((c) => {
      const next = !c
      localStorage.setItem(NAV_COLLAPSED_KEY, next ? '1' : '0')
      return next
    })
  }

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab)
    setSelectedId(null)
  }

  const title =
    activeTab.type === 'all'
      ? 'Wszystkie'
      : activeTab.type === 'others'
        ? 'Pozostałe'
        : (mailboxes.find((m) => m.address === activeTab.address)?.label ??
          activeTab.address)

  return (
    <div className={collapsed ? 'app nav-collapsed' : 'app'}>
      <MailboxNav
        mailboxes={mailboxes}
        active={activeTab}
        onSelect={selectTab}
        collapsed={collapsed}
        onToggle={toggleNav}
        onLogout={logout}
      />
      <EmailList
        title={title}
        activeTab={activeTab}
        allAddresses={allAddresses}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      <main className="main">
        {selectedId ? (
          <EmailView id={selectedId} />
        ) : (
          <p className="muted pad">Wybierz maila z listy.</p>
        )}
      </main>
    </div>
  )
}

export default App
