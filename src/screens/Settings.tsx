import { Database, Download, FileUp, ShieldCheck, Trash2, Vibrate } from 'lucide-react'
import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, setSetting } from '../db/db'
import { clearAllData, downloadBackup, exportAllData, importAllData } from '../lib/backup'

export default function Settings() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const scanDepthRow = useLiveQuery(() => db.settings.get('scanDepth'), [], undefined)
  const scanDepth = typeof scanDepthRow?.value === 'number' ? scanDepthRow.value : 8

  const hapticsRow = useLiveQuery(() => db.settings.get('haptics'), [], undefined)
  const haptics = hapticsRow?.value !== false

  const exportData = async () => {
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      const data = await exportAllData()
      downloadBackup(data)
      setNotice('Backup downloaded.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Export failed.')
    } finally {
      setBusy(false)
    }
  }

  const importFile = async (file: File) => {
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as unknown
      if (!window.confirm('Restore this backup? This replaces all data on this device.')) {
        return
      }
      await importAllData(parsed)
      setNotice('Backup restored.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Import failed.')
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const clearAll = async () => {
    if (!window.confirm('Delete ALL data on this device? This cannot be undone.')) {
      return
    }
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      await clearAllData()
      setNotice('All data cleared.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Clear failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="screen">
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>
        Engine, feedback and data management. Everything stays on this device.
      </p>

      {error ? (
        <div className="banner banner--danger" role="alert" style={{ marginTop: 14 }}>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="banner banner--good" role="status" style={{ marginTop: 14 }}>
          <span>{notice}</span>
        </div>
      ) : null}

      <section className="section">
        <div className="section__head">
          <span className="label">Engine</span>
          <span className="section__meta">local stockfish</span>
        </div>
        <div className="card card--pad">
          <div className="spread">
            <div>
              <div className="h3">Scan depth</div>
              <div className="caption">Higher is slower but more accurate.</div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {[6, 8, 10].map((depth) => (
                <button
                  key={depth}
                  type="button"
                  className={`btn btn--sm ${scanDepth === depth ? 'btn--primary' : 'btn--outline'}`}
                  onClick={() => void setSetting('scanDepth', depth)}
                  disabled={busy}
                >
                  {depth}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Feedback</span>
          <span className="section__meta">device</span>
        </div>
        <div className="card card--pad">
          <div className="spread">
            <div className="row" style={{ gap: 10 }}>
              <Vibrate size={16} aria-hidden="true" />
              <div>
                <div className="h3">Haptics</div>
                <div className="caption">Vibrate on drill answers.</div>
              </div>
            </div>
            <button
              type="button"
              className={`toggle${haptics ? ' is-on' : ''}`}
              onClick={() => void setSetting('haptics', !haptics)}
              aria-pressed={haptics}
            >
              <span className="toggle__dot" aria-hidden="true" />
              {haptics ? 'On' : 'Off'}
            </button>
          </div>
          <div style={{ marginTop: 14 }} className="spread">
            <div className="row" style={{ gap: 10 }}>
              <Database size={16} aria-hidden="true" />
              <div>
                <div className="h3">Theme</div>
                <div className="caption">Dark only for now.</div>
              </div>
            </div>
            <button type="button" className="toggle is-on" disabled aria-pressed={true}>
              <span className="toggle__dot" aria-hidden="true" />
              Dark
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Backup</span>
          <span className="section__meta">JSON file</span>
        </div>
        <div className="card card--pad">
          <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, marginBottom: 12 }}>
            Export every table to a JSON file, or restore from one.
          </p>
          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              className="btn btn--primary grow"
              onClick={() => void exportData()}
              disabled={busy}
            >
              <Download size={15} aria-hidden="true" />
              Export backup
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void importFile(file)
                event.target.value = ''
              }}
            />
            <button
              type="button"
              className="btn btn--outline grow"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
            >
              <FileUp size={15} aria-hidden="true" />
              Import backup
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Danger zone</span>
          <span className="section__meta">irreversible</span>
        </div>
        <div className="card card--pad">
          <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, marginBottom: 12 }}>
            Remove every table from this device, including accounts and settings.
          </p>
          <button
            type="button"
            className="btn btn--ghost btn--block"
            style={{ color: 'var(--danger)' }}
            onClick={() => void clearAll()}
            disabled={busy}
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear all data
          </button>
        </div>
      </section>

      <div className="banner" style={{ marginTop: 16 }}>
        <ShieldCheck className="banner__icon" size={15} aria-hidden="true" />
        <span>
          Backups are plain JSON. Keep them somewhere safe — they contain your
          games, analysis and account names.
        </span>
      </div>
    </div>
  )
}