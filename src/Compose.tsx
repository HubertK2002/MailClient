import { useState } from 'react'
import { useMutation, gql } from 'urql'
import './Compose.css'

type SendResult = { status: 'ok' | 'error'; message: string | null }

type Attachment = {
  filename: string
  content: string // base64 (bez prefiksu data:)
  contentType: string | null
  size: number
}

const MAX_TOTAL_BYTES = 10 * 1024 * 1024 // 10 MB łącznie

const SEND = gql`
  mutation Send(
    $from: String
    $to: [String!]!
    $subject: String!
    $body: String!
    $attachments: [SendAttachment!]
  ) {
    sendEmail(
      from: $from
      to: $to
      subject: $subject
      body: $body
      attachments: $attachments
    ) {
      status
      message
    }
  }
`

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      resolve(result.split(',')[1] ?? '') // usuń prefiks "data:...;base64,"
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export default function Compose({
  fromOptions,
  fixedFrom,
  initialTo,
  initialSubject,
  initialFrom,
  onClose,
  onSent,
}: {
  fromOptions: string[]
  fixedFrom: string | null
  initialTo?: string
  initialSubject?: string
  initialFrom?: string
  onClose: () => void
  onSent: () => void
}) {
  const [from, setFrom] = useState(fixedFrom ?? initialFrom ?? fromOptions[0] ?? '')
  const [to, setTo] = useState(initialTo ?? '')
  const [subject, setSubject] = useState(initialSubject ?? '')
  const [body, setBody] = useState('')
  const [attachments, setAttachments] = useState<Attachment[]>([])
  const [message, setMessage] = useState<string | null>(null)

  const [{ fetching }, send] = useMutation<{ sendEmail: SendResult }>(SEND)

  const totalBytes = attachments.reduce((sum, a) => sum + a.size, 0)

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = '' // pozwól wybrać ten sam plik ponownie
    setMessage(null)

    let running = totalBytes
    const added: Attachment[] = []
    for (const file of files) {
      if (running + file.size > MAX_TOTAL_BYTES) {
        setMessage('Łączny rozmiar załączników przekracza 10 MB.')
        break
      }
      const content = await fileToBase64(file)
      added.push({
        filename: file.name,
        content,
        contentType: file.type || null,
        size: file.size,
      })
      running += file.size
    }
    if (added.length) setAttachments((prev) => [...prev, ...added])
  }

  const removeAttachment = (i: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== i))
  }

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
      attachments: attachments.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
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
          rows={9}
          placeholder="Treść wiadomości…"
          required
        />

        {attachments.length > 0 && (
          <ul className="compose-files">
            {attachments.map((a, i) => (
              <li key={i} className="compose-file">
                <span className="compose-file-name">📎 {a.filename}</span>
                <span className="compose-file-size">{formatSize(a.size)}</span>
                <button
                  type="button"
                  className="compose-file-x"
                  onClick={() => removeAttachment(i)}
                  title="Usuń załącznik"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="compose-actions">
          {message && <span className="error">{message}</span>}
          <label className="compose-attach" title="Załącz plik">
            📎 Załącz
            <input type="file" multiple onChange={onFiles} hidden />
          </label>
          <button type="submit" disabled={fetching}>
            {fetching ? 'Wysyłanie…' : 'Wyślij'}
          </button>
        </div>
      </form>
    </div>
  )
}
