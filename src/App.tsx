import { useRef, useState } from 'react'
import { useQuery, useMutation, gql } from 'urql'
import Login from './Login'
import Compose from './Compose'
import FolderManager from './FolderManager'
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
  to: string[]
  subject: string | null
  receivedAt: string
  direction: string
  readAt: string | null
  attachments: { id: string }[]
}

type EmailDetail = {
  id: string
  from: string
  to: string[]
  subject: string | null
  receivedAt: string
  direction: string
  fetchStatus: string
  htmlBody: string | null
  textBody: string | null
  attachments: Attachment[]
}

type Mailbox = {
  label: string
  address: string
}

type Folder = {
  id: string
  label: string
  field: string // 'from' | 'to'
  pattern: string
  priority: number
}

type DemoAccount = {
  id: string
  address: string
  createdAt: string
  expiresAt: string | null
  emailsCount: number
}

type AbuseReport = {
  id: string
  reason: string
  details: string | null
  reportedEmailId: string | null
  reporterContact: string | null
  resolved: boolean
  createdAt: string
}

// Aktywna skrzynka: wszystkie / zakładka / pozostałe / wysłane.
type ActiveTab =
  | { type: 'all' }
  | { type: 'folder'; folderId: string }
  | { type: 'others' }
  | { type: 'sent' }

// --- Zapytania GraphQL ---
const EMAILS_QUERY = gql`
  query Emails(
    $search: String
    $folderId: ID
    $others: Boolean
    $direction: String
  ) {
    emails(
      first: 50
      search: $search
      folderId: $folderId
      others: $others
      direction: $direction
    ) {
      data {
        id
        from
        to
        subject
        receivedAt
        direction
        readAt
        attachments {
          id
        }
      }
    }
  }
`

const MARK_READ = gql`
  mutation MarkRead($id: ID!) {
    markRead(id: $id)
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

const FOLDERS_QUERY = gql`
  query Folders {
    folders {
      id
      label
      field
      pattern
      priority
    }
  }
`

const INSTANCE_QUERY = gql`
  query Instance {
    instance {
      demoRegistrationEnabled
      demoDomain
      demoPrefix
    }
  }
`

const ME_QUERY = gql`
  query Me {
    me {
      type
      demoAddress
    }
  }
`

const LOGOUT_MUTATION = gql`
  mutation Logout {
    logout
  }
`

const DEMO_ACCOUNTS_QUERY = gql`
  query DemoAccounts {
    demoAccounts {
      id
      address
      createdAt
      expiresAt
      emailsCount
    }
  }
`

const DEMO_ACCOUNT_EMAILS_QUERY = gql`
  query DemoAccountEmails($userId: ID!) {
    demoAccountEmails(userId: $userId) {
      id
      from
      subject
      receivedAt
      attachments {
        id
      }
    }
  }
`

const ABUSE_REPORTS_QUERY = gql`
  query AbuseReports {
    abuseReports {
      id
      reason
      details
      reportedEmailId
      reporterContact
      resolved
      createdAt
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
      direction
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
  if (a.type === 'folder' && b.type === 'folder') return a.folderId === b.folderId
  return true
}

// --- Pionowe, zwijane menu skrzynek (lewa kolumna) ---
function MailboxNav({
  folders,
  active,
  onSelect,
  collapsed,
  onToggle,
  onLogout,
  demo,
  accountAddress,
  isAdmin,
  demoAdminActive,
  onOpenDemoAdmin,
  reportsActive,
  onOpenReports,
  onCompose,
  onManageFolders,
}: {
  folders: Folder[]
  active: ActiveTab
  onSelect: (tab: ActiveTab) => void
  collapsed: boolean
  onToggle: () => void
  onLogout: () => void
  demo: boolean
  accountAddress?: string | null
  isAdmin: boolean
  demoAdminActive: boolean
  onOpenDemoAdmin: () => void
  reportsActive: boolean
  onOpenReports: () => void
  onCompose: () => void
  onManageFolders: () => void
}) {
  const item = (tab: ActiveTab, badge: string, label: string) => (
    <button
      key={label}
      title={collapsed ? label : undefined}
      className={
        !demoAdminActive && sameTab(active, tab) ? 'nav-item active' : 'nav-item'
      }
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

      {demo && !collapsed && accountAddress && (
        <div className="nav-account" title={accountAddress}>
          {accountAddress}
        </div>
      )}

      <button
        type="button"
        className="nav-compose"
        onClick={onCompose}
        title={collapsed ? 'Napisz' : undefined}
      >
        <span className="nav-badge">✏️</span>
        {!collapsed && <span className="nav-label">Napisz</span>}
      </button>

      <div className="nav-items">
        {/* W trybie demo konto ma jedną skrzynkę — bez zakładek. */}
        {item({ type: 'all' }, '📥', demo ? 'Skrzynka' : 'Wszystkie')}
        {!demo &&
          folders.map((f) =>
            item(
              { type: 'folder', folderId: f.id },
              f.label.charAt(0).toUpperCase(),
              f.label,
            ),
          )}
        {!demo && item({ type: 'others' }, '📂', 'Pozostałe')}
        {item({ type: 'sent' }, '📤', 'Wysłane')}
        {isAdmin && (
          <button
            type="button"
            className="nav-manage"
            onClick={onManageFolders}
            title={collapsed ? 'Zarządzaj zakładkami' : undefined}
          >
            <span className="nav-badge">⚙</span>
            {!collapsed && <span className="nav-label">Zakładki…</span>}
          </button>
        )}

        {/* Osobna sekcja admina — oddzielona od skrzynki. */}
        {isAdmin && (
          <>
            <div className="nav-divider" />
            <button
              type="button"
              title={collapsed ? 'Konta demo' : undefined}
              className={demoAdminActive ? 'nav-item active' : 'nav-item'}
              onClick={onOpenDemoAdmin}
            >
              <span className="nav-badge">👤</span>
              {!collapsed && <span className="nav-label">Konta demo</span>}
            </button>
            <button
              type="button"
              title={collapsed ? 'Zgłoszenia' : undefined}
              className={reportsActive ? 'nav-item active' : 'nav-item'}
              onClick={onOpenReports}
            >
              <span className="nav-badge">🚩</span>
              {!collapsed && <span className="nav-label">Zgłoszenia</span>}
            </button>
          </>
        )}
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
  selectedId,
  onSelect,
  markedRead,
}: {
  title: string
  activeTab: ActiveTab
  selectedId: string | null
  onSelect: (id: string) => void
  markedRead: Set<string>
}) {
  const [search, setSearch] = useState('')
  const isSent = activeTab.type === 'sent'

  const [result] = useQuery<{ emails: { data: EmailListItem[] } }>({
    query: EMAILS_QUERY,
    variables: {
      search: search || null,
      folderId: activeTab.type === 'folder' ? activeTab.folderId : null,
      others: activeTab.type === 'others' ? true : null,
      direction: isSent ? 'outbound' : 'inbound',
    },
    // Zawsze odświeżaj z sieci, żeby świeżo wysłany mail od razu był w „Wysłanych".
    requestPolicy: 'cache-and-network',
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
        {data?.emails.data.map((email) => {
          const unread = !email.readAt && !markedRead.has(email.id)
          return (
          <li
            key={email.id}
            className={
              'item' +
              (email.id === selectedId ? ' active' : '') +
              (unread ? ' unread' : '')
            }
            onClick={() => onSelect(email.id)}
          >
            <div className="item-top">
              <span className="from">
                {unread && <span className="unread-dot" title="Nieprzeczytana" />}
                {isSent ? `do: ${email.to.join(', ')}` : email.from}
              </span>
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
          )
        })}
        {data && data.emails.data.length === 0 && (
          <li className="muted item">Brak maili.</li>
        )}
      </ul>
    </aside>
  )
}

function EmailView({
  id,
  onReply,
}: {
  id: string
  onReply: (init: { to: string; subject: string; recipients: string[] }) => void
}) {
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
        <div className="reader-title">
          <h2>{email.subject || '(bez tematu)'}</h2>
          {email.direction === 'inbound' && (
            <button
              type="button"
              className="reply-btn"
              onClick={() =>
                onReply({
                  to: email.from,
                  subject: email.subject?.startsWith('Re:')
                    ? email.subject
                    : `Re: ${email.subject ?? ''}`,
                  recipients: email.to,
                })
              }
            >
              ↩ Odpowiedz
            </button>
          )}
        </div>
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

// --- Panel admina: lista kont demo ---
function DemoAccountsList({
  selectedAccountId,
  onSelectAccount,
}: {
  selectedAccountId: string | null
  onSelectAccount: (account: DemoAccount) => void
}) {
  const [res] = useQuery<{ demoAccounts: DemoAccount[] }>({
    query: DEMO_ACCOUNTS_QUERY,
  })
  const { data, fetching, error } = res

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h1>Konta demo</h1>
      </div>
      {fetching && <p className="muted pad">Ładowanie…</p>}
      {error && <p className="error pad">Błąd: {error.message}</p>}
      <ul className="list">
        {data?.demoAccounts.map((a) => (
          <li
            key={a.id}
            className={a.id === selectedAccountId ? 'item active' : 'item'}
            onClick={() => onSelectAccount(a)}
          >
            <div className="item-top">
              <span className="from">{a.address}</span>
              <span className="date">✉ {a.emailsCount}</span>
            </div>
            <div className="subject">
              wygasa: {a.expiresAt ? formatDate(a.expiresAt) : '—'}
            </div>
          </li>
        ))}
        {data && data.demoAccounts.length === 0 && (
          <li className="muted item">Brak kont demo.</li>
        )}
      </ul>
    </aside>
  )
}

// --- Panel admina: maile wybranego konta demo ---
function DemoAccountEmails({
  account,
  onBack,
  selectedId,
  onSelect,
}: {
  account: DemoAccount
  onBack: () => void
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const [res] = useQuery<{ demoAccountEmails: EmailListItem[] }>({
    query: DEMO_ACCOUNT_EMAILS_QUERY,
    variables: { userId: account.id },
  })
  const { data, fetching, error } = res

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <button type="button" className="link" onClick={onBack}>
          ← Konta demo
        </button>
        <h1>{account.address}</h1>
      </div>
      {fetching && <p className="muted pad">Ładowanie…</p>}
      {error && <p className="error pad">Błąd: {error.message}</p>}
      <ul className="list">
        {data?.demoAccountEmails.map((email) => (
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
                <span className="clip"> 📎{email.attachments.length}</span>
              )}
            </div>
          </li>
        ))}
        {data && data.demoAccountEmails.length === 0 && (
          <li className="muted item">Brak maili.</li>
        )}
      </ul>
    </aside>
  )
}

// --- Panel admina: lista zgłoszeń nadużyć ---
function ReportsList({
  selectedReportId,
  onSelect,
}: {
  selectedReportId: string | null
  onSelect: (report: AbuseReport) => void
}) {
  const [res] = useQuery<{ abuseReports: AbuseReport[] }>({
    query: ABUSE_REPORTS_QUERY,
    requestPolicy: 'cache-and-network',
  })
  const { data, fetching, error } = res

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h1>Zgłoszenia</h1>
      </div>
      {fetching && <p className="muted pad">Ładowanie…</p>}
      {error && <p className="error pad">Błąd: {error.message}</p>}
      <ul className="list">
        {data?.abuseReports.map((r) => (
          <li
            key={r.id}
            className={r.id === selectedReportId ? 'item active' : 'item'}
            onClick={() => onSelect(r)}
          >
            <div className="item-top">
              <span className="from">{r.reason}</span>
              <span className="date">{formatDate(r.createdAt)}</span>
            </div>
            <div className="subject">
              {r.reporterContact || 'bez kontaktu'}
              {r.resolved && <span className="clip"> ✓</span>}
            </div>
          </li>
        ))}
        {data && data.abuseReports.length === 0 && (
          <li className="muted item">Brak zgłoszeń.</li>
        )}
      </ul>
    </aside>
  )
}

// --- Panel admina: szczegóły zgłoszenia ---
function ReportView({ report }: { report: AbuseReport }) {
  return (
    <section className="reader">
      <header className="reader-head">
        <div className="reader-title">
          <h2>{report.reason}</h2>
        </div>
        <div className="meta">
          <div>
            <strong>Kontakt:</strong> {report.reporterContact || '—'}
          </div>
          <div>
            <strong>Dot. wiadomości:</strong> {report.reportedEmailId || '—'}
          </div>
          <div>
            <strong>Status:</strong>{' '}
            {report.resolved ? 'obsłużone' : 'nieobsłużone'}
          </div>
          <div className="muted">{formatDate(report.createdAt)}</div>
        </div>
      </header>
      <pre className="body-text">{report.details || '(brak szczegółów)'}</pre>
    </section>
  )
}

const NAV_COLLAPSED_KEY = 'nav_collapsed'

function App() {
  const [authed, setAuthed] = useState<boolean>(() => !!getToken())
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set())
  const [activeTab, setActiveTab] = useState<ActiveTab>({ type: 'all' })
  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem(NAV_COLLAPSED_KEY) === '1',
  )
  const [adminView, setAdminView] = useState<'demo' | 'reports' | null>(null)
  const [demoAccount, setDemoAccount] = useState<DemoAccount | null>(null)
  const [selectedReport, setSelectedReport] = useState<AbuseReport | null>(null)
  const nextDraft = useRef(0)
  const [activeDraft, setActiveDraft] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<{
    id: string
    to?: string
    subject?: string
    from?: string
  }[]>([])

  const [instRes] = useQuery<{
    instance: {
      demoRegistrationEnabled: boolean
      demoDomain: string | null
      demoPrefix: string | null
    }
  }>({
    query: INSTANCE_QUERY,
  })
  const demoRegistrationEnabled = instRes.data?.instance.demoRegistrationEnabled ?? false
  const demoDomain = instRes.data?.instance.demoDomain ?? null
  const demoPrefix = instRes.data?.instance.demoPrefix ?? null

  // Widok zależy od typu ZALOGOWANEGO konta, nie od instancji.
  const [meRes] = useQuery<{ me: { type: string; demoAddress: string | null } | null }>({
    query: ME_QUERY,
    pause: !authed,
  })
  const account = meRes.data?.me
  const isAdmin = account?.type === 'admin'
  const isDemo = account?.type === 'demo'

  // Adresy nadawcze (do „Od" przy wysyłce) — tylko dla admina.
  const [mbResult] = useQuery<{ mailboxes: Mailbox[] }>({
    query: MAILBOXES_QUERY,
    pause: !isAdmin,
  })
  const mailboxes = isAdmin ? (mbResult.data?.mailboxes ?? []) : []

  // Zakładki (foldery) — źródło zakładek w menu (tylko admin).
  const [folderRes, refetchFolders] = useQuery<{ folders: Folder[] }>({
    query: FOLDERS_QUERY,
    pause: !isAdmin,
  })
  const folders = isAdmin ? (folderRes.data?.folders ?? []) : []

  const [managingFolders, setManagingFolders] = useState(false)

  const [, doLogout] = useMutation(LOGOUT_MUTATION)
  const [, doMarkRead] = useMutation(MARK_READ)

  if (instRes.fetching) {
    return <p className="muted pad">Ładowanie…</p>
  }

  if (!authed) {
    return (
      <Login
        canRegister={demoRegistrationEnabled}
        demoDomain={demoDomain}
        demoPrefix={demoPrefix}
        onLoggedIn={() => setAuthed(true)}
      />
    )
  }

  // Po zalogowaniu czekamy, aż poznamy typ konta — żeby nie mrugnąć złym widokiem.
  if (meRes.fetching && !account) {
    return <p className="muted pad">Ładowanie…</p>
  }

  const logout = () => {
    // Najpierw unieważnij token na serwerze (żądanie niesie jeszcze aktualny token),
    // dopiero potem wyczyść stan lokalny.
    doLogout({}).finally(() => {
      clearToken()
      setSelectedId(null)
      setActiveTab({ type: 'all' })
      setAdminView(null)
      setDemoAccount(null)
      setSelectedReport(null)
      setAuthed(false)
    })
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
    setAdminView(null)
    setDemoAccount(null)
    setSelectedReport(null)
  }

  const openDemoAdmin = () => {
    setAdminView('demo')
    setDemoAccount(null)
    setSelectedId(null)
    setSelectedReport(null)
  }

  const openReports = () => {
    setAdminView('reports')
    setSelectedReport(null)
    setSelectedId(null)
    setDemoAccount(null)
  }

  const title =
    activeTab.type === 'sent'
      ? 'Wysłane'
      : isDemo
        ? 'Skrzynka'
        : activeTab.type === 'all'
          ? 'Wszystkie'
          : activeTab.type === 'others'
            ? 'Pozostałe'
            : (folders.find((f) => f.id === activeTab.folderId)?.label ?? 'Zakładka')

  const fromOptions = mailboxes.map((m) => m.address)
  const fixedFrom = isDemo ? (account?.demoAddress ?? null) : null

  const openCompose = (init: { to?: string; subject?: string; from?: string } = {}) => {
    const id = String(nextDraft.current++)
    setDrafts(prev => [...prev, { ...init, id }])
    setActiveDraft(id)
  }

  const closeDraft = (id: string) => {
    setDrafts(prev => prev.filter(draft => draft.id !== id))
    setActiveDraft(current => current === id ? null : current)
  }

  // Odpowiedź: nadawcą jest adres, na który przyszedł oryginał (jeśli to jedna
  // ze skrzynek admina), a nie domyślny adres.
  const handleReply = (init: { to: string; subject: string; recipients: string[] }) => {
    const from = init.recipients.find((r) => fromOptions.includes(r))
    openCompose({ to: init.to, subject: init.subject, from })
  }

  // Otwarcie maila = oznaczenie jako przeczytany (lokalnie od razu + na serwerze).
  const openEmail = (id: string) => {
    setSelectedId(id)
    if (!readIds.has(id)) {
      setReadIds((prev) => new Set(prev).add(id))
      doMarkRead({ id })
    }
  }

  const onSent = () => {
    setAdminView(null)
    setDemoAccount(null)
    setSelectedReport(null)
    setSelectedId(null)
    setActiveTab({ type: 'sent' })
  }

  return (
    <div className={collapsed ? 'app nav-collapsed' : 'app'}>
      <MailboxNav
        folders={folders}
        active={activeTab}
        onSelect={selectTab}
        collapsed={collapsed}
        onToggle={toggleNav}
        onLogout={logout}
        demo={isDemo}
        accountAddress={account?.demoAddress}
        isAdmin={isAdmin}
        demoAdminActive={adminView === 'demo'}
        onOpenDemoAdmin={openDemoAdmin}
        reportsActive={adminView === 'reports'}
        onOpenReports={openReports}
        onCompose={() => openCompose()}
        onManageFolders={() => setManagingFolders(true)}
      />

      {adminView === 'demo' ? (
        demoAccount ? (
          <DemoAccountEmails
            account={demoAccount}
            onBack={() => {
              setDemoAccount(null)
              setSelectedId(null)
            }}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        ) : (
          <DemoAccountsList
            selectedAccountId={null}
            onSelectAccount={(a) => {
              setDemoAccount(a)
              setSelectedId(null)
            }}
          />
        )
      ) : adminView === 'reports' ? (
        <ReportsList
          selectedReportId={selectedReport?.id ?? null}
          onSelect={setSelectedReport}
        />
      ) : (
        <EmailList
          key={
            activeTab.type === 'folder' ? `folder:${activeTab.folderId}` : activeTab.type
          }
          title={title}
          activeTab={activeTab}
          selectedId={selectedId}
          onSelect={openEmail}
          markedRead={readIds}
        />
      )}

      <main className="main">
        {adminView === 'reports' ? (
          selectedReport ? (
            <ReportView report={selectedReport} />
          ) : (
            <p className="muted pad">Wybierz zgłoszenie.</p>
          )
        ) : selectedId ? (
          <EmailView id={selectedId} onReply={handleReply} />
        ) : (
          <p className="muted pad">
            {adminView === 'demo' && !demoAccount
              ? 'Wybierz konto demo.'
              : 'Wybierz maila z listy.'}
          </p>
        )}
      </main>

      <div className="drafts">
        {drafts.map(draft => (
          <Compose
            key={draft.id}
            fromOptions={fromOptions}
            fixedFrom={fixedFrom}
            initialTo={draft.to}
            initialSubject={draft.subject}
            initialFrom={draft.from}
            minimized={activeDraft !== draft.id}
            onMinimize={() => setActiveDraft(null)}
            onRestore={() => setActiveDraft(draft.id)}
            onClose={() => closeDraft(draft.id)}
            onSent={() => {
              closeDraft(draft.id)
              onSent()
            }}
          />
        ))}
      </div>

      {managingFolders && (
        <FolderManager
          folders={folders}
          onClose={() => setManagingFolders(false)}
          onChanged={() => refetchFolders({ requestPolicy: 'network-only' })}
        />
      )}
    </div>
  )
}

export default App
