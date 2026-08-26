import { useState } from 'react'
import { useMutation, gql } from 'urql'
import './FolderManager.css'

type Folder = {
  id: string
  label: string
  field: string
  pattern: string
  priority: number
}

const CREATE = gql`
  mutation CreateFolder($label: String!, $field: String!, $pattern: String!, $priority: Int) {
    createFolder(label: $label, field: $field, pattern: $pattern, priority: $priority) {
      id
    }
  }
`

const UPDATE = gql`
  mutation UpdateFolder($id: ID!, $label: String, $field: String, $pattern: String, $priority: Int) {
    updateFolder(id: $id, label: $label, field: $field, pattern: $pattern, priority: $priority) {
      id
    }
  }
`

const DELETE = gql`
  mutation DeleteFolder($id: ID!) {
    deleteFolder(id: $id)
  }
`

export default function FolderManager({
  folders,
  onClose,
  onChanged,
}: {
  folders: Folder[]
  onClose: () => void
  onChanged: () => void
}) {
  const [editId, setEditId] = useState<string | null>(null)
  const [label, setLabel] = useState('')
  const [field, setField] = useState('from')
  const [pattern, setPattern] = useState('')
  const [priority, setPriority] = useState(0)
  const [msg, setMsg] = useState<string | null>(null)

  const [{ fetching: creating }, create] = useMutation(CREATE)
  const [{ fetching: updating }, update] = useMutation(UPDATE)
  const [, del] = useMutation(DELETE)
  const busy = creating || updating

  const reset = () => {
    setEditId(null)
    setLabel('')
    setField('from')
    setPattern('')
    setPriority(0)
  }

  const startEdit = (f: Folder) => {
    setEditId(f.id)
    setLabel(f.label)
    setField(f.field)
    setPattern(f.pattern)
    setPriority(f.priority)
    setMsg(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMsg(null)
    if (!label.trim() || !pattern.trim()) {
      setMsg('Podaj nazwę i wzorzec.')
      return
    }
    const vars = {
      label: label.trim(),
      field,
      pattern: pattern.trim(),
      priority: Number(priority) || 0,
    }
    const res = editId ? await update({ id: editId, ...vars }) : await create(vars)
    if (res.error) {
      setMsg('Nie udało się zapisać.')
      return
    }
    reset()
    onChanged()
  }

  const remove = async (id: string) => {
    await del({ id })
    if (editId === id) reset()
    onChanged()
  }

  return (
    <div className="fm-overlay" onClick={onClose}>
      <div className="fm" onClick={(e) => e.stopPropagation()}>
        <div className="fm-head">
          <h2>Zakładki</h2>
          <button type="button" className="fm-x" onClick={onClose} title="Zamknij">
            ✕
          </button>
        </div>

        <p className="fm-hint">
          Reguła kieruje maile do zakładki po <strong>nadawcy</strong> lub{' '}
          <strong>odbiorcy</strong>. Wzorzec obsługuje <code>*</code> (np.{' '}
          <code>noreply*</code>). Przy kilku dopasowaniach wygrywa: wyższy priorytet →
          reguła po nadawcy → dokładniejszy wzorzec.
        </p>

        <ul className="fm-list">
          {folders.map((f) => (
            <li key={f.id} className={editId === f.id ? 'fm-item editing' : 'fm-item'}>
              <span className="fm-item-label">{f.label}</span>
              <span className="fm-item-rule">
                {f.field === 'from' ? 'od' : 'do'}: {f.pattern}
              </span>
              <span className="fm-item-pr" title="Priorytet">
                p{f.priority}
              </span>
              <button type="button" className="fm-icon" onClick={() => startEdit(f)} title="Edytuj">
                ✎
              </button>
              <button type="button" className="fm-icon danger" onClick={() => remove(f.id)} title="Usuń">
                ✕
              </button>
            </li>
          ))}
          {folders.length === 0 && <li className="fm-empty">Brak zakładek.</li>}
        </ul>

        <form className="fm-form" onSubmit={submit}>
          <h3>{editId ? 'Edytuj zakładkę' : 'Nowa zakładka'}</h3>
          <div className="fm-row">
            <input
              className="fm-grow"
              placeholder="Nazwa (np. Pracuj)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <select value={field} onChange={(e) => setField(e.target.value)}>
              <option value="from">Nadawca</option>
              <option value="to">Odbiorca</option>
            </select>
          </div>
          <div className="fm-row">
            <input
              className="fm-grow"
              placeholder="Wzorzec, np. noreply* lub adres@domena.pl"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
            />
            <input
              className="fm-pr"
              type="number"
              title="Priorytet (wyższy wygrywa)"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            />
          </div>
          {msg && <p className="error fm-msg">{msg}</p>}
          <div className="fm-actions">
            {editId && (
              <button type="button" className="link" onClick={reset}>
                Anuluj edycję
              </button>
            )}
            <button type="submit" disabled={busy}>
              {busy ? '…' : editId ? 'Zapisz' : 'Dodaj'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
