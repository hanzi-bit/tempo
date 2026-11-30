import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  ChevronRight,
  CloudDownload,
  Database,
  FileUp,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { db, getSetting, setSetting } from '../db/db'
import { formatTimeControl, relativeDate } from '../lib/format'
import { importPgn, syncChesscom, syncLichess } from '../lib/sources'
import { runner } from '../lib/analysis/runner'

type Busy = 'lichess' | 'chesscom' | 'all' | null

interface Progress {
  label: string
  fetched: number
  saved: number
}

export default function Accounts() {
  const [lichessName, setLichessName] = useState('')
  const [chessName, setChessName] = useState('')
  const [pgnText, setPgnText] = useState('')
  const [busy, setBusy] = useState<Busy>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const abort = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const count = useLiveQuery(() => db.games.count(), [], 0)
  const newest = useLiveQuery(
    () => db.games.orderBy('playedAt').reverse().limit(1).toArray(),
    [],
    [],
  )
  const savedLichess = useLiveQuery(
    () => db.games.where('source').equals('lichess').count(),
    [],
    0,
  )
  const savedChesscom = useLiveQuery(
    () => db.games.where('source').equals('chesscom').count(),
    [],
    0,
  )

  useEffect(() => {
    void (async () => {
      const [l, c] = await Promise.all([
        getSetting<string>('lichessUsername'),
        getSetting<string>('chesscomUsername'),
      ])
      if (l) setLichessName(l)
      if (c) setChessName(c)
    })()
  }, [])

  const runSync = async (target: Busy) => {
    console.log('[Accounts] runSync', target)
    setError(null)
    setNotice(null)
    setProgress(null)

    const lichess = lichessName.trim()
    const chesscom = chessName.trim()
    const sources: Array<'lichess' | 'chesscom'> =
      target === 'all'
        ? [lichess ? 'lichess' : null, chesscom ? 'chesscom' : null].filter(
            (value): value is 'lichess' | 'chesscom' => value !== null,
          )
        : target
          ? [target]
          : []

    if (sources.length === 0) {
      setError('Add a username first.')
      return
    }

    const controller = new AbortController()
    abort.current = controller
    setBusy(target)
    let total = 0

    try {
      for (const source of sources) {
        if (source === 'lichess') {
          await setSetting('lichessUsername', lichess)
          const since = await getSetting<number>('lichessSyncedAt')
          const result = await syncLichess(lichess, {
            signal: controller.signal,
            since: since ? since - 24 * 60 * 60 * 1000 : undefined,
            onProgress: (update) =>
              setProgress({ label: update.label, fetched: update.fetched, saved: update.saved }),
          })
          total += result.fetched
          await setSetting('lichessSyncedAt', Date.now())
        } else {
          await setSetting('chesscomUsername', chesscom)
          const since = await getSetting<number>('chesscomSyncedAt')
          const result = await syncChesscom(chesscom, {
            signal: controller.signal,
            since: since ? since - 31 * 24 * 60 * 60 * 1000 : undefined,
            onProgress: (update) =>
              setProgress({ label: update.label, fetched: update.fetched, saved: update.saved }),
          })
          total += result.fetched
          await setSetting('chesscomSyncedAt', Date.now())
        }
      }
      setNotice(
        total > 0
          ? `${total.toLocaleString()} ${total === 1 ? 'game' : 'games'} checked. Your library is up to date.`
          : 'Already up to date. No new games.',
      )
      if (total > 0) void runner.autoQueue(12)
    } catch (caught) {
      console.error('[Accounts] sync failed', caught)
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        setNotice('Sync cancelled. Games already downloaded are kept.')
      } else {
        setError(caught instanceof Error ? caught.message : 'Sync failed.')
      }
    } finally {
      abort.current = null
      setBusy(null)
      setProgress(null)
    }
  }

  const importText = async () => {
    setError(null)
    setNotice(null)
    setImporting(true)
    try {
      const result = await importPgn(pgnText, lichessName.trim() || chessName.trim() || undefined)
      setNotice(
        `${result.saved.toLocaleString()} ${result.saved === 1 ? 'game' : 'games'} imported from PGN.`,
      )
      setPgnText('')
      if (result.saved > 0) void runner.autoQueue(12)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Import failed.')
    } finally {
      setImporting(false)
    }
  }

  const readFile = async (file: File) => {
    setError(null)
    const text = await file.text()
    setPgnText(text)
    setNotice(`Loaded ${file.name}. Press import to store it.`)
  }

  const removeAll = async () => {
    if (!window.confirm('Remove every downloaded game and analysis from this device?')) {
      return
    }
    await db.transaction('rw', db.games, db.analyses, db.moments, async () => {
      await db.games.clear()
      await db.analyses.clear()
      await db.moments.clear()
    })
    setNotice('Library cleared. Account names are kept.')
  }

  const lastGame = newest?.[0]

  return (
    <div className="screen">
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.55 }}>
        Sync your own games once, then train from them offline. Names, PGNs and
        analysis stay in this browser — nothing is uploaded.
      </p>

      {error ? (
        <div className="banner banner--danger" role="alert" style={{ marginTop: 14 }}>
          <TriangleAlert className="banner__icon" size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="banner banner--good" role="status" style={{ marginTop: 14 }}>
          <Check className="banner__icon" size={15} aria-hidden="true" />
          <span>{notice}</span>
        </div>
      ) : null}

      <section className="source-card">
        <div className="source-card__head">
          <div>
            <div className="source-card__name">Lichess</div>
            <div className="source-card__meta">
              {savedLichess ?? 0} games stored
              {savedLichess ? ' · rated and casual' : ' · public API'}
            </div>
          </div>
          {savedLichess ? <span className="chip chip--sage">Connected</span> : null}
        </div>
        <form
          className="source-card__form"
          onSubmit={(event) => {
            event.preventDefault()
            void runSync('lichess')
          }}
        >
          <input
            className="input"
            value={lichessName}
            onChange={(event) => setLichessName(event.target.value)}
            placeholder="Lichess username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Lichess username"
          />
          <button
            className="btn btn--outline btn--sm"
            type="button"
            disabled={busy !== null || !lichessName.trim()}
            onClick={() => void runSync('lichess')}
          >
            {busy === 'lichess' || busy === 'all' ? (
              <LoaderCircle size={14} className="spin" aria-hidden="true" />
            ) : (
              <CloudDownload size={14} aria-hidden="true" />
            )}
            Sync
          </button>
        </form>
      </section>

      <section className="source-card">
        <div className="source-card__head">
          <div>
            <div className="source-card__name">Chess.com</div>
            <div className="source-card__meta">
              {savedChesscom ?? 0} games stored
              {savedChesscom ? ' · public archives' : ' · public API'}
            </div>
          </div>
          {savedChesscom ? <span className="chip chip--sage">Connected</span> : null}
        </div>
        <form
          className="source-card__form"
          onSubmit={(event) => {
            event.preventDefault()
            void runSync('chesscom')
          }}
        >
          <input
            className="input"
            value={chessName}
            onChange={(event) => setChessName(event.target.value)}
            placeholder="Chess.com username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Chess.com username"
          />
          <button
            className="btn btn--outline btn--sm"
            type="button"
            disabled={busy !== null || !chessName.trim()}
            onClick={() => void runSync('chesscom')}
          >
            {busy === 'chesscom' || busy === 'all' ? (
              <LoaderCircle size={14} className="spin" aria-hidden="true" />
            ) : (
              <CloudDownload size={14} aria-hidden="true" />
            )}
            Sync
          </button>
        </form>
      </section>

      {busy ? (
        <div className="syncbox" role="status" aria-live="polite">
          <div className="syncbox__top">
            <span className="syncbox__pulse" aria-hidden="true" />
            <span className="h3">{progress?.label ?? 'Connecting…'}</span>
            <button
              className="navbtn"
              onClick={() => abort.current?.abort()}
              aria-label="Cancel sync"
            >
              <X size={17} />
            </button>
          </div>
          <div className="progress" aria-hidden="true">
            <div className="progress__fill progress__fill--live" />
          </div>
          <div className="mono muted" style={{ marginTop: 8, fontSize: 10.5 }}>
            {progress ? `${progress.fetched} fetched · newest first` : 'Reading archives'}
          </div>
        </div>
      ) : null}

      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <button
          className="btn btn--primary grow"
          onClick={() => void runSync('all')}
          disabled={busy !== null || (!lichessName.trim() && !chessName.trim())}
        >
          <CloudDownload size={16} aria-hidden="true" />
          Sync everything
        </button>
      </div>

      <section className="section">
        <div className="section__head">
          <span className="label">Import a PGN</span>
          <span className="section__meta">any site</span>
        </div>
        <div className="import">
          <textarea
            className="textarea"
            value={pgnText}
            onChange={(event) => setPgnText(event.target.value)}
            placeholder='Paste PGN here — one game or a whole export.'
            rows={5}
            aria-label="PGN text"
          />
          <div className="import__actions">
            <input
              ref={fileInput}
              type="file"
              accept=".pgn,application/x-chess-pgn,text/plain"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void readFile(file)
                event.target.value = ''
              }}
            />
            <button
              className="btn btn--outline btn--sm"
              onClick={() => fileInput.current?.click()}
              type="button"
            >
              <FileUp size={14} aria-hidden="true" />
              Choose file
            </button>
            <button
              className="btn btn--gold btn--sm"
              onClick={() => void importText()}
              disabled={importing || pgnText.trim().length === 0}
              type="button"
            >
              {importing ? (
                <LoaderCircle size={14} className="spin" aria-hidden="true" />
              ) : null}
              Import
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Library</span>
          <span className="section__meta">on this device</span>
        </div>
        <div className="card card--pad">
          <div className="spread">
            <div>
              <div className="ledger__value" style={{ fontSize: 24 }}>
                {count ?? 0}
              </div>
              <div className="caption">games stored</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="h3">
                {lastGame ? relativeDate(lastGame.playedAt) : 'Nothing yet'}
              </div>
              <div className="caption">
                {lastGame
                  ? `${lastGame.white} — ${lastGame.black} · ${formatTimeControl(lastGame.timeControl)}`
                  : 'No games downloaded'}
              </div>
            </div>
          </div>
          {lastGame ? (
            <Link
              to={`/games/${encodeURIComponent(lastGame.id)}`}
              className="btn btn--outline btn--block btn--sm"
              style={{ marginTop: 12 }}
            >
              Open newest game
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <span className="label">Backup</span>
          <span className="section__meta">JSON</span>
        </div>
        <Link to="/you/settings" className="btn btn--outline btn--block">
          Open backup & settings
        </Link>
      </section>

      <div className="banner" style={{ marginTop: 16 }}>
        <ShieldCheck className="banner__icon" size={15} aria-hidden="true" />
        <span>
          Lichess and Chess.com are read with their public APIs. Tempo never
          posts, changes or deletes anything on your accounts.
        </span>
      </div>

      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <Database size={14} className="muted" aria-hidden="true" />
        <span className="caption">Storage is managed by the browser.</span>
        <button
          className="btn btn--ghost btn--sm"
          style={{ marginLeft: 'auto', color: 'var(--danger)' }}
          onClick={() => void removeAll()}
          disabled={!count}
        >
          Clear library
        </button>
      </div>
    </div>
  )
}
