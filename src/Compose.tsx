import { useRef, useState } from 'react'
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
    $htmlBody: String
    $attachments: [SendAttachment!]
  ) {
    sendEmail(
      from: $from
      to: $to
      subject: $subject
      body: $body
      htmlBody: $htmlBody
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

const formats = [
  ['bold', 'Pogrubienie', <b key="b">B</b>],
  ['italic', 'Kursywa', <i key="i">I</i>],
  ['underline', 'Podkreślenie', <u key="u">U</u>],
  ['strikeThrough', 'Przekreślenie', <s key="s">S</s>],
  ['insertUnorderedList', 'Lista punktowana', '• ≡'],
  ['insertOrderedList', 'Lista numerowana', '1. ≡'],
  ['removeFormat', 'Usuń formatowanie tekstu', 'Tx'],
] as const

function formattedBody(editor: HTMLElement) {
  const copy = editor.cloneNode(true) as HTMLElement
  for (const node of copy.querySelectorAll('*')) {
    if (!node.matches('b,strong,i,em,u,s,strike,div,p,ul,ol,li,br')) {
      node.replaceWith(...node.childNodes)
      continue
    }
    for (const name of node.getAttributeNames()) node.removeAttribute(name)
  }
  return copy.innerHTML
}

export default function Compose({
  fromOptions,
  fixedFrom,
  initialTo,
  initialSubject,
  initialFrom,
  minimized,
  onMinimize,
  onRestore,
  onClose,
  onSent,
}: {
  fromOptions: string[]
  fixedFrom: string | null
  initialTo?: string
  initialSubject?: string
  initialFrom?: string
  minimized: boolean
  onMinimize: () => void
  onRestore: () => void
  onClose: () => void
  onSent: () => void
}) {
  const [from, setFrom] = useState(fixedFrom ?? initialFrom ?? fromOptions[0] ?? '')
  const [to, setTo] = useState(initialTo ?? '')
  const [subject, setSubject] = useState(initialSubject ?? '')
  const [maximized, setMaximized] = useState(false)
  const sizeLabel = maximized ? 'Przywróć rozmiar okna' : 'Maksymalizuj'
  const editor = useRef<HTMLDivElement>(null)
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
    const field = editor.current
    if (!field || fetching) return
    const body = field.innerText
    if (!body.trim()) {
      field.focus()
      return setMessage('Wpisz treść wiadomości.')
    }
    const htmlBody = formattedBody(field)
    const recipients = to
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const res = await send({
      from: fixedFrom ? undefined : from,
      to: recipients,
      subject,
      body,
      htmlBody,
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
    <>
      {minimized && (
        <button className="draft" type="button" onClick={onRestore}>
          <span>{fetching ? 'Wysyłanie…' : message ? 'Błąd wysyłki' : 'Szkic'}</span>
          <strong>{subject.trim() || to.trim() || 'Nowa wiadomość'}</strong>
          ↗
        </button>
      )}
      <div className={maximized ? 'compose-overlay maximized' : 'compose-overlay'} hidden={minimized} onClick={onMinimize}
        onKeyDown={e => { if (e.key === 'Escape') onMinimize() }}>
        <form className="compose" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
          <div className="compose-head">
            <h2>Nowa wiadomość</h2>
            <button type="button" className="compose-x" onClick={onMinimize} title="Minimalizuj" aria-label="Minimalizuj">−</button>
            <button
              type="button"
              className="compose-x"
              onClick={() => setMaximized(current => !current)}
              title={sizeLabel}
              aria-label={sizeLabel}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
                {maximized && <path d="M5 5V2h9v9h-3" />}
                <rect x="2" y={maximized ? 5 : 2} width={maximized ? 9 : 12} height={maximized ? 9 : 12} rx="1" />
              </svg>
            </button>
            <button type="button" className="compose-x" disabled={fetching} title="Usuń szkic" aria-label="Usuń szkic"
              onClick={() => {
                if (window.confirm('Usunąć szkic wraz z załącznikami?')) onClose()
              }}>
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

          <div className="compose-tools" role="group" aria-label="Formatowanie tekstu">
            {formats.map(([command, title, icon]) => (
              <button key={command} type="button" title={title} aria-label={title} disabled={fetching}
                onMouseDown={e => e.preventDefault()}
                onClick={() => {
                  editor.current?.focus()
                  document.execCommand('styleWithCSS', false, 'false')
                  document.execCommand(command)
                }}>
                {icon}
              </button>
            ))}
          </div>
          <div
            ref={editor}
            className="compose-body"
            contentEditable={!fetching}
            role="textbox"
            aria-label="Treść wiadomości"
            aria-multiline="true"
            aria-required="true"
            onDrop={e => e.preventDefault()}
            onPaste={e => {
              e.preventDefault()
              document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
            }}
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
    </>
  )
}
