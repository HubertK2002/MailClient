import { useState } from 'react'
import { useMutation, gql } from 'urql'
import './Compose.css'

type SendResult = { status: 'ok' | 'error'; message: string | null }

const SEND = gql`
  mutation Send($from: String, $to: [String!]!, $subject: String!, $body: String!) {
    sendEmail(from: $from, to: $to, subject: $subject, body: $body) {
      status
      message
    }
  }
`

export default function Compose({
  fromOptions,
  fixedFrom,
  initialTo,
  initialSubject,
  onClose,
  onSent,
}: {
  fromOptions: string[]
  fixedFrom: string | null
  initialTo?: string
  initialSubject?: string
  onClose: () => void
  onSent: () => void
}) {
  const [from, setFrom] = useState(fixedFrom ?? fromOptions[0] ?? '')
  const [to, setTo] = useState(initialTo ?? '')
  const [subject, setSubject] = useState(initialSubject ?? '')
  const [body, setBody] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const [{ fetching }, send] = useMutation<{ sendEmail: SendResult }>(SEND)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    const recipients = to
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const res = await send({
      from: fixedFrom ? undefined : from,
      to: recipients,
      subject,
      body,
    })
    const r = res.data?.sendEmail
    if (!r) return setMessage('Błąd połączenia z serwerem.')
    if (r.status === 'ok') {
      onSent()
    } else {
      setMessage(r.message)
    }
  }

  return (
    <div className="compose-overlay" onClick={onClose}>
      <form className="compose" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="compose-head">
          <h2>Nowa wiadomość</h2>
          <button type="button" className="compose-x" onClick={onClose} title="Zamknij">
            ✕
          </button>
        </div>

        <label className="compose-row">
          <span>Od</span>
          {fixedFrom ? (
            <input value={fixedFrom} readOnly />
          ) : (
            <select value={from} onChange={(e) => setFrom(e.target.value)}>
              {fromOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
        </label>

        <label className="compose-row">
          <span>Do</span>
          <input
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="adres@domena.pl (można kilka po przecinku)"
            required
          />
        </label>

        <label className="compose-row">
          <span>Temat</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} required />
        </label>

        <textarea
          className="compose-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={10}
          placeholder="Treść wiadomości…"
          required
        />

        <div className="compose-actions">
          {message && <span className="error">{message}</span>}
          <button type="submit" disabled={fetching}>
            {fetching ? 'Wysyłanie…' : 'Wyślij'}
          </button>
        </div>
      </form>
    </div>
  )
}
