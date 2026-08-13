import { useState } from 'react'
import { useMutation, gql } from 'urql'
import { setToken } from './auth'
import './Login.css'

type AuthResult = {
  status: 'ok' | 'invalid' | 'locked' | 'unlocked'
  token: string | null
  message: string | null
  lockedUntil: string | null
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

export default function Login({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [locked, setLocked] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const [loginState, doLogin] = useMutation<{ login: AuthResult }>(LOGIN)
  const [unlockState, doUnlock] = useMutation<{ unlock: AuthResult }>(UNLOCK)

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await doLogin({ email, password })
    const r = res.data?.login
    if (!r) {
      setMessage('Błąd połączenia z serwerem.')
      return
    }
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
    if (!r) {
      setMessage('Błąd połączenia z serwerem.')
      return
    }
    setMessage(r.message)
    if (r.status === 'unlocked') {
      setLocked(false)
      setCode('')
    }
  }

  const busy = loginState.fetching || unlockState.fetching

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={locked ? submitUnlock : submitLogin}>
        <h1>Poczta</h1>
        <p className="login-sub">Zaloguj się, aby zobaczyć skrzynkę</p>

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
      </form>
    </div>
  )
}
