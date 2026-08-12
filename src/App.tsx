import { useState } from 'react'
import { useQuery, gql } from 'urql'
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

// --- Zapytania GraphQL ---
const EMAILS_QUERY = gql`
  query Emails($search: String) {
    emails(first: 50, search: $search) {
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

function EmailList({
  selectedId,
  onSelect,
}: {
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const [search, setSearch] = useState('')
  const [result] = useQuery<{ emails: { data: EmailListItem[] } }>({
    query: EMAILS_QUERY,
    variables: { search: search || null },
  })

  const { data, fetching, error } = result

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h1>Skrzynka</h1>
        <input
          className="search"
          type="search"
          placeholder="Szukaj…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {fetching && <p className="muted">Ładowanie…</p>}
      {error && <p className="error">Błąd: {error.message}</p>}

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

function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  return (
    <div className="app">
      <EmailList selectedId={selectedId} onSelect={setSelectedId} />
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
