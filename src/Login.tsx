import { useState } from 'react'
import { useMutation, gql } from 'urql'
import { setToken } from './auth'
import './Login.css'

type AuthResult = {
  status: 'ok' | 'invalid' | 'locked' | 'unlocked'
  token: string | null
  message: string | null
}

const LOGIN = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      status
      token
      message
    }
  }
`

const UNLOCK = gql`
  mutation Unlock($email: String!, $code: String!) {
    unlock(email: $email, code: $code) {
      status
      message
    }
  }
`

const REGISTER = gql`
  mutation Register($accessToken: String!, $name: String!, $password: String!) {
    registerDemo(accessToken: $accessToken, name: $name, password: $password) {
      status
      token
      message
    }
  }
`

export default function Login({
  canRegister,
  demoDomain,
  demoPrefix,
  onLoggedIn,
}: {
  canRegister: boolean
  demoDomain: string | null
  demoPrefix: string | null
  onLoggedIn: () => void
}) {
  const [view, setView] = useState<'login' | 'register'>('login')

  // wspólne pola logowania
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [locked, setLocked] = useState(false)

  // pola rejestracji demo
  const [accessToken, setAccessToken] = useState('')
  const [name, setName] = useState('')
  const [regPassword, setRegPassword] = useState('')

  const [message, setMessage] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  const [loginState, doLogin] = useMutation<{ login: AuthResult }>(LOGIN)
  const [unlockState, doUnlock] = useMutation<{ unlock: AuthResult }>(UNLOCK)
  const [regState, doRegister] = useMutation<{ registerDemo: AuthResult }>(REGISTER)

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await doLogin({ email, password })
    const r = res.data?.login
    if (!r) return setMessage('Błąd połączenia z serwerem.')
    setMessage(r.message)
    if (r.status === 'ok' && r.token) {
      setToken(r.token)
      onLoggedIn()
    } else if (r.status === 'locked') {
      setLocked(true)
    }
  }

  const submitUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await doUnlock({ email, code })
    const r = res.data?.unlock
    if (!r) return setMessage('Błąd połączenia z serwerem.')
    setMessage(r.message)
    if (r.status === 'unlocked') {
      setLocked(false)
      setCode('')
    }
  }

  const submitRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await doRegister({ accessToken, name, password: regPassword })
    const r = res.data?.registerDemo
    if (!r) return setMessage('Błąd połączenia z serwerem.')
    setMessage(r.message)
    setOk(r.status === 'ok')
    if (r.status === 'ok' && r.token) {
      setToken(r.token)
      onLoggedIn()
    }
  }

  const busy = loginState.fetching || unlockState.fetching || regState.fetching

  const logo = (
    <div className="login-logo" aria-hidden="true">
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="m3.5 7.5 8.5 5.5 8.5-5.5" />
      </svg>
    </div>
  )

  // --- Ekran rejestracji konta demo (jeśli włączona) ---
  if (canRegister && view === 'register') {
    return (
      <div className="login-wrap">
        <form className="login-card" onSubmit={submitRegister}>
          {logo}
          <h1>Konto testowe</h1>
          <p className="login-sub">
            Załóż tymczasową skrzynkę (ważną kilka dni) za pomocą tokenu dostępu.
          </p>

          <label>
            Token dostępu
            <input
              type="text"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              required
            />
          </label>

          <label>
            Nazwa skrzynki
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.toLowerCase())}
              placeholder="np. jan.kowalski"
              required
            />
          </label>
          {name && demoDomain && (
            <p className="login-sub">
              Twój adres: <strong>{demoPrefix ?? ''}{name}@{demoDomain}</strong>
            </p>
          )}

          <label>
            Hasło
            <input
              type="password"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              autoComplete="new-password"
              required
            />
          </label>

          <button type="submit" disabled={busy}>
            {busy ? '…' : 'Załóż konto'}
          </button>

          {message && <p className={ok ? 'login-msg' : 'login-msg warn'}>{message}</p>}

          <button type="button" className="link" onClick={() => setView('login')}>
            ← Mam już konto
          </button>
        </form>
      </div>
    )
  }

  // --- Ekran logowania (+ ewentualnie odblokowanie) ---
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={locked ? submitUnlock : submitLogin}>
        {logo}
        <h1>HK Mail</h1>
        <p className="login-sub">
          {locked ? 'Odblokuj konto kodem z emaila' : 'Zaloguj się, aby zobaczyć skrzynkę'}
        </p>

        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
        </label>

        {!locked ? (
          <label>
            Hasło
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
        ) : (
          <label>
            Kod odblokowujący (z emaila zapasowego)
            <input
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6 cyfr"
              required
            />
          </label>
        )}

        <button type="submit" disabled={busy}>
          {busy ? '…' : locked ? 'Odblokuj' : 'Zaloguj'}
        </button>

        {message && (
          <p className={locked ? 'login-msg warn' : 'login-msg'}>{message}</p>
        )}

        {locked && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setLocked(false)
              setMessage(null)
            }}
          >
            ← Wróć do logowania
          </button>
        )}

        {canRegister && !locked && (
          <button type="button" className="link" onClick={() => setView('register')}>
            Nie masz konta? Załóż testowe →
          </button>
        )}
      </form>
    </div>
  )
}
