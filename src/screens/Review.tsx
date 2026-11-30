import { Chess } from 'chess.js'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  RefreshCw,
  Sparkles,
  Square,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import Board from '../components/Board'
import EvalBar from '../components/EvalBar'
import {
  demoGames,
  OPERA_EVAL,
  OPERA_MOMENTS,
  OPERA_PGN,
  type DemoMoment,
} from '../data/demo'
import { db, type GameRow, type MomentRow } from '../db/db'
import { runner } from '../lib/analysis/runner'
import { qualityLabel, UNKNOWN_CP, type MoveQuality } from '../lib/analysis/score'
import { useRunner } from '../lib/analysis/useRunner'
import { clampCp, formatEval } from '../lib/eval'
import { formatTimeControl } from '../lib/format'

interface Ply {
  fen: string
  san: string
  from: string
  to: string
  number: number
  color: 'w' | 'b'
}

const QUALITIES: MoveQuality[] = [
  'best',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
]

function buildPlies(pgn: string): Ply[] {
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch {
    return []
  }
  const header = pgn.match(/^\[FEN\s+"([^"]+)"\]/m)
  const startFen = header?.[1] ?? new Chess().fen()

  const history = chess.history({ verbose: true })
  const plies: Ply[] = [
    {
      fen: startFen,
      san: '',
      from: '',
      to: '',
      number: 0,
      color: 'w',
    },
  ]
  for (const move of history) {
    plies.push({
      fen: move.after,
      san: move.san,
      from: move.from,
      to: move.to,
      number: 0,
      color: move.color,
    })
  }
  return plies.map((ply, index) => ({
    ...ply,
    number: Math.ceil(index / 2),
  }))
}

function graphSeries(evals: Int16Array | null): number[] | null {
  if (!evals || evals.length < 2) return null
  let lastKnown = -1
  for (let index = 0; index < evals.length; index += 1) {
    if (evals[index] !== UNKNOWN_CP) lastKnown = index
  }
  if (lastKnown < 1) return null
  const series: number[] = []
  let carry = 0
  for (let index = 0; index <= lastKnown; index += 1) {
    const value = evals[index]
    if (value !== UNKNOWN_CP) carry = value
    series.push(carry)
  }
  return series
}

function toDemoMoments(rows: MomentRow[]): DemoMoment[] {
  return rows.map((row) => {
    const quality = QUALITIES.includes(row.kind as MoveQuality)
      ? (row.kind as MoveQuality)
      : 'mistake'
    const evidence = row.bestMove
      ? `The engine prefers ${row.bestMove}.`
      : 'The engine prefers a different move here.'
    const before = typeof row.cpBefore === 'number' ? formatEval(row.cpBefore) : '—'
    const after = typeof row.cpAfter === 'number' ? formatEval(row.cpAfter) : '—'
    return {
      ply: row.ply,
      san: row.playedMove,
      label: qualityLabel(quality),
      short: row.bestMove
        ? `${row.playedMove} played · engine prefers ${row.bestMove}`
        : `${row.playedMove} played`,
      eval: `−${row.swing.toFixed(1)}`,
      good: false,
      note: `You played ${row.playedMove}. ${evidence} The evaluation moved from ${before} to ${after} (${row.swing.toFixed(1)} win-probability points).`,
      hint: 'Name the move you would choose before revealing the engine line.',
    }
  })
}

export default function Review() {
  const { gameId } = useParams()
  const { openCoach } = useOutletContext<ShellContext>()
  const demo = demoGames.find((item) => item.id === gameId)

  type StoredGame = GameRow | 'missing'
  const stored = useLiveQuery<StoredGame, 'loading'>(
    async (): Promise<StoredGame> => {
      if (!gameId) return 'missing'
      const found = await db.games.get(gameId)
      return found ?? 'missing'
    },
    [gameId],
    'loading',
  )

  const analysis = useLiveQuery(
    async () => {
      if (!gameId) return 'none' as const
      const row = await db.analyses.get(gameId)
      return row ?? ('none' as const)
    },
    [gameId],
    'loading' as const,
  )

  const momentRows = useLiveQuery<MomentRow[], MomentRow[]>(
    async () =>
      gameId ? db.moments.where('gameId').equals(gameId).sortBy('ply') : [],
    [gameId],
    [],
  )

  const engineState = useRunner()

  const loading = !demo && stored === 'loading'
  const dbGame = typeof stored === 'object' ? stored : undefined
  const pgn = demo?.id === 'opera' ? OPERA_PGN : dbGame?.pgn

  const plies = useMemo(() => (pgn ? buildPlies(pgn) : []), [pgn])
  const isOpera = demo?.id === 'opera'
  const analysisRow = analysis && typeof analysis === 'object' ? analysis : null
  const storedSeries = analysisRow
    ? graphSeries(new Int16Array(analysisRow.evals))
    : null
  const evals = isOpera ? OPERA_EVAL : storedSeries
  const moments = isOpera
    ? OPERA_MOMENTS
    : momentRows
      ? toDemoMoments(momentRows)
      : []

  const [ply, setPly] = useState(0)
  const [showCoach, setShowCoach] = useState(true)
  const [revealed, setRevealed] = useState<number | null>(null)
  const [flipped, setFlipped] = useState(false)
  const graphRef = useRef<HTMLDivElement>(null)

  const total = Math.max(0, plies.length - 1)
  const current = plies[ply]
  const lastMove =
    ply > 0 && plies[ply]
      ? ([plies[ply].from, plies[ply].to] as [string, string])
      : null

  useEffect(() => {
    setPly(0)
    setRevealed(null)
  }, [gameId])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') setPly((value) => Math.max(0, value - 1))
      if (event.key === 'ArrowRight')
        setPly((value) => Math.min(total, value + 1))
      if (event.key === 'Home') setPly(0)
      if (event.key === 'End') setPly(total)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  const isScanning =
    engineState.running && Boolean(gameId) && engineState.gameId === gameId
  const scanPercent = isScanning
    ? engineState.total
      ? Math.round((engineState.ply / engineState.total) * 100)
      : 0
    : 0

  if (loading || analysis === 'loading') {
    return (
      <div className="screen">
        <div className="empty">
          <div className="empty__icon">
            <RefreshCw size={18} />
          </div>
          <div className="empty__title">Loading game…</div>
          <p className="empty__text">Reading the stored PGN from this device.</p>
        </div>
      </div>
    )
  }

  if (!demo && !dbGame) {
    return (
      <div className="screen">
        <div className="empty">
          <div className="empty__icon">
            <TriangleAlert size={20} />
          </div>
          <div className="empty__title">Game not found</div>
          <p className="empty__text">
            This game is not in the library. Go back and pick another one.
          </p>
          <div className="empty__actions">
            <Link to="/games" className="btn btn--outline btn--sm">
              Back to games
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (demo?.status === 'queued' && plies.length === 0) {
    return (
      <div className="screen">
        <div className="verdict">
          <div className="verdict__eyebrow">
            <span className="label">{demo.event}</span>
            <span className="chip chip--gold">Queued</span>
          </div>
          <h1 className="verdict__title">Analysis has not reached this game.</h1>
          <p className="verdict__text">
            Each game is scanned move by move, then the biggest swings are
            re-searched deeper. The review opens itself once that finishes — no
            need to keep the app open.
          </p>
          <div className="accuracy">
            <div className="accuracy__item">
              <span className="accuracy__value">—</span>
              <span className="accuracy__label">Accuracy</span>
            </div>
            <div className="accuracy__item">
              <span className="accuracy__value">—</span>
              <span className="accuracy__label">Moments</span>
            </div>
          </div>
        </div>

        <div className="card card--pad" style={{ marginTop: 18 }}>
          <div className="spread">
            <div>
              <div className="h3">Opera study is ready</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>
                17 moves · three teaching moments
              </div>
            </div>
            <Link to="/games/opera" className="btn btn--gold btn--sm">
              Open study
            </Link>
          </div>
        </div>

        <div className="banner" style={{ marginTop: 14 }}>
          <RefreshCw className="banner__icon" size={15} aria-hidden="true" />
          <span>
            Analysis runs locally on your device. Nothing is uploaded, and it
            pauses automatically to keep the phone responsive.
          </span>
        </div>
      </div>
    )
  }

  if (plies.length === 0) {
    return (
      <div className="screen">
        <div className="empty">
          <div className="empty__icon">
            <TriangleAlert size={20} />
          </div>
          <div className="empty__title">PGN could not be read</div>
          <p className="empty__text">
            This game uses a variant or notation Tempo does not replay yet.
            Standard chess games are supported.
          </p>
          <div className="empty__actions">
            <Link to="/games" className="btn btn--outline btn--sm">
              Back to games
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const white = demo?.white ?? dbGame?.white ?? 'White'
  const black = demo?.black ?? dbGame?.black ?? 'Black'
  const result = demo?.result ?? dbGame?.result ?? '*'
  const opening = demo?.opening ?? dbGame?.opening ?? 'Unknown opening'
  const event = demo?.event ?? dbGame?.event ?? ''
  const timeControl = demo?.timeControl ?? dbGame?.timeControl ?? ''
  const accuracy =
    demo?.accuracy ??
    (analysisRow && (analysisRow.scanned ?? 0) > 4
      ? { white: Math.round(analysisRow.accuracyWhite), black: Math.round(analysisRow.accuracyBlack) }
      : undefined)
  const cp = evals ? (evals[ply] ?? 0) : 0

  const graphPoints = evals
    ? evals.map((value, index) => {
        const x = (index / (evals.length - 1)) * 320
        const y = 32 - (clampCp(value) / 600) * 27
        return [x, y] as const
      })
    : []
  const graphLine = graphPoints
    .map(
      ([x, y], index) =>
        `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`,
    )
    .join(' ')
  const graphArea = evals ? `${graphLine} L320 64 L0 64 Z` : ''
  const zeroY = 32

  const seekPly = (clientX: number) => {
    const rect = graphRef.current?.getBoundingClientRect()
    if (!rect) return
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    setPly(Math.round(ratio * total))
  }

  const momentIndex = moments.findIndex((item) => item.ply === ply)
  const activeMoment = momentIndex >= 0 ? moments[momentIndex] : null
  const nextMoment = moments.find((item) => item.ply > ply) ?? moments[0]

  return (
    <div className="review">
      <div className="review-board">
        <div className="review-board__inner">
          <div className="board-row">
            {evals ? <EvalBar cp={cp} /> : null}
            <div className="board-frame">
              <Board
                fen={current.fen}
                orientation={flipped ? 'black' : 'white'}
                viewOnly
                lastMove={lastMove}
                arrows={
                  showCoach && activeMoment && revealed === activeMoment.ply
                    ? [
                        {
                          orig: lastMove?.[0] ?? '',
                          dest: lastMove?.[1] ?? '',
                        },
                      ]
                    : []
                }
                label={`${white} against ${black}, move ${current.number}`}
              />
            </div>
          </div>

          <div className="boardbar">
            <div className="navbtns">
              <button
                className="navbtn"
                onClick={() => setPly(0)}
                disabled={ply === 0}
                aria-label="Go to start"
              >
                <ChevronFirst size={18} />
              </button>
              <button
                className="navbtn"
                onClick={() => setPly((value) => Math.max(0, value - 1))}
                disabled={ply === 0}
                aria-label="Previous move"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                className="navbtn"
                onClick={() => setPly((value) => Math.min(total, value + 1))}
                disabled={ply === total}
                aria-label="Next move"
              >
                <ChevronRight size={20} />
              </button>
              <button
                className="navbtn"
                onClick={() => setPly(total)}
                disabled={ply === total}
                aria-label="Go to end"
              >
                <ChevronLast size={18} />
              </button>
            </div>

            <div className="mono muted" aria-live="polite">
              {ply === 0
                ? 'Start'
                : `${Math.ceil(ply / 2)}${ply % 2 === 0 ? '…' : '.'} ${current.san}`}
              {evals ? (
                <span style={{ marginLeft: 8, color: 'var(--ivory-dim)' }}>
                  {formatEval(cp)}
                </span>
              ) : null}
            </div>

            <button
              className={`toggle${showCoach ? ' is-on' : ''}`}
              onClick={() => setShowCoach((value) => !value)}
              aria-pressed={showCoach}
            >
              <span className="toggle__dot" aria-hidden="true" />
              Coach
            </button>
          </div>
        </div>
      </div>

      <div className="movebar" aria-label="Moves">
        {plies.slice(1).map((item, index) => {
          const target = index + 1
          const isWhite = item.color === 'w'
          return (
            <button
              key={`${item.san}-${target}`}
              className={`move${ply === target ? ' is-on' : ''}`}
              onClick={() => setPly(target)}
              aria-label={`Move ${target}, ${item.san}`}
            >
              {isWhite ? (
                <span className="move__no">{Math.ceil(target / 2)}.</span>
              ) : null}
              {item.san}
            </button>
          )
        })}
      </div>

      <div className="review-body">
        <div className="verdict">
          <div className="verdict__eyebrow">
            <span className="label">
              {activeMoment ? 'Teaching moment' : event || opening}
            </span>
            {activeMoment ? (
              <span className="chip chip--gold">
                {momentIndex + 1} of {moments.length}
              </span>
            ) : (
              <span className="chip chip--plain">
                {formatTimeControl(timeControl)} · {result}
              </span>
            )}
          </div>
          <h1 className="verdict__title">
            {activeMoment
              ? activeMoment.label
              : current.san
                ? `${current.san} — keep looking.`
                : `${white} — ${black}`}
          </h1>
          <p className="verdict__text">
            {activeMoment
              ? activeMoment.note
              : 'Step through the moves and name the threat before you reveal the next one. Analysis attaches engine evidence to this game once the scan runs.'}
          </p>

          {accuracy ? (
            <div className="accuracy">
              <div className="accuracy__item">
                <span className="accuracy__value">{accuracy.white}</span>
                <span className="accuracy__label">White</span>
              </div>
              <div className="accuracy__item">
                <span className="accuracy__value">{accuracy.black}</span>
                <span className="accuracy__label">Black</span>
              </div>
              <div className="accuracy__item">
                <span className="accuracy__value">{moments.length}</span>
                <span className="accuracy__label">Moments</span>
              </div>
            </div>
          ) : null}

          {evals ? (
            <div
              className="graph"
              ref={graphRef}
              role="slider"
              tabIndex={0}
              aria-label="Evaluation graph"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={ply}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                seekPly(event.clientX)
              }}
              onPointerMove={(event) => {
                if (event.buttons === 1) seekPly(event.clientX)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft')
                  setPly((value) => Math.max(0, value - 1))
                if (event.key === 'ArrowRight')
                  setPly((value) => Math.min(total, value + 1))
              }}
            >
              <svg viewBox="0 0 320 64" preserveAspectRatio="none">
                <path d={graphArea} className="graph__area" />
                <line
                  x1="0"
                  x2="320"
                  y1={zeroY}
                  y2={zeroY}
                  className="graph__zero"
                />
                <path d={graphLine} className="graph__line" />
              </svg>
              <span
                className="graph__cursor"
                style={{ left: `${(Math.min(ply, evals.length - 1) / Math.max(1, evals.length - 1)) * 100}%` }}
              />
            </div>
          ) : null}

          {!isOpera ? (
            <div className="engine-panel">
              <div className="engine-panel__head">
                <span className="engine-panel__icon" aria-hidden="true">
                  <Cpu size={15} strokeWidth={1.8} />
                </span>
                <span className="grow">
                  <span className="h3" style={{ display: 'block' }}>
                    {isScanning
                      ? 'Scanning this game'
                      : analysisRow
                        ? 'Local scan attached'
                        : 'No engine scan yet'}
                  </span>
                  <span className="caption" style={{ display: 'block' }}>
                    {isScanning
                      ? `${engineState.ply} of ${engineState.total} positions · depth 8`
                      : analysisRow
                        ? `Depth ${analysisRow.depth} · ${analysisRow.scanned ?? 0} of ${plies.length} positions`
                        : 'Depth 8 across every move, then the biggest swings become drills.'}
                  </span>
                </span>
              </div>

              {isScanning ? (
                <>
                  <span className="engine-panel__track" aria-hidden="true">
                    <span
                      className="engine-panel__fill"
                      style={{ width: `${scanPercent}%` }}
                    />
                  </span>
                  <button
                    className="btn btn--outline btn--sm btn--block"
                    style={{ marginTop: 10 }}
                    onClick={() => runner.cancel()}
                  >
                    <Square size={12} aria-hidden="true" />
                    Stop scan
                  </button>
                </>
              ) : (
                <div className="engine-panel__actions">
                  <button
                    className="btn btn--gold btn--sm"
                    onClick={() => {
                      if (gameId) void runner.enqueue(gameId)
                    }}
                  >
                    <Cpu size={14} aria-hidden="true" />
                    {analysisRow ? 'Scan again' : 'Scan this game'}
                  </button>
                  <span className="caption">
                    Runs on this device. Screen can stay on this page.
                  </span>
                </div>
              )}

              {engineState.lastError &&
              (!engineState.gameId || engineState.gameId === gameId) ? (
                <p className="engine-panel__error">{engineState.lastError}</p>
              ) : null}
            </div>
          ) : null}
        </div>

        {moments.length > 0 ? (
          <section className="section">
            <div className="section__head">
              <span className="label">Training moments</span>
              <span className="section__meta">
                {isOpera ? 'from the study' : 'from your own game'}
              </span>
            </div>
            <div className="moments">
              {moments.map((item) => (
                <button
                  key={item.ply}
                  className={`moment${ply === item.ply ? ' is-active' : ''}`}
                  onClick={() => {
                    setPly(item.ply)
                    setRevealed(null)
                  }}
                >
                  <span className="moment__ply">
                    {Math.ceil(item.ply / 2)}
                    {item.ply % 2 === 0 ? '…' : '.'}
                  </span>
                  <span className="moment__body">
                    <span className="moment__top">
                      <span className="moment__san">{item.san}</span>
                      <span className="moment__label">{item.label}</span>
                    </span>
                    <span className="moment__meta">{item.short}</span>
                  </span>
                  <span className={`moment__delta${item.good ? ' is-good' : ''}`}>
                    {item.eval}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : analysisRow && !isScanning ? (
          <div className="banner banner--good" style={{ marginTop: 14 }}>
            <Cpu className="banner__icon" size={15} aria-hidden="true" />
            <span>
              No mistakes above 8 win-probability points in this scan. Clean
              game — the next plan can push harder.
            </span>
          </div>
        ) : null}

        {activeMoment ? (
          <section className="ask" aria-live="polite">
            <div className="label" style={{ marginBottom: 6 }}>
              Ask yourself first
            </div>
            <h2 className="ask__q">Why does {activeMoment.san} work here?</h2>
            <p className="ask__sub">
              {revealed === activeMoment.ply
                ? activeMoment.note
                : activeMoment.hint}
            </p>
            <div className="ask__actions">
              {revealed === activeMoment.ply ? (
                <button
                  className="btn btn--outline btn--sm"
                  onClick={() => setRevealed(null)}
                >
                  <Eye size={14} aria-hidden="true" />
                  Hide again
                </button>
              ) : (
                <button
                  className="btn btn--gold btn--sm"
                  onClick={() => setRevealed(activeMoment.ply)}
                >
                  Reveal the idea
                </button>
              )}
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => openCoach('This game')}
              >
                <Sparkles size={14} aria-hidden="true" />
                Ask coach
              </button>
            </div>
          </section>
        ) : (
          <section className="ask">
            <div className="label" style={{ marginBottom: 6 }}>
              Next teaching moment
            </div>
            <h2 className="ask__q">
              {moments.length > 0
                ? nextMoment.label
                : 'The scan is not attached yet.'}
            </h2>
            <p className="ask__sub">
              {moments.length > 0
                ? `Move ${Math.ceil(nextMoment.ply / 2)} holds the next decision. Try to find it before jumping there.`
                : 'You can still step through every move now. Engine evidence, accuracy and drills will attach to this game after analysis.'}
            </p>
            <div className="ask__actions">
              {moments.length > 0 ? (
                <button
                  className="btn btn--outline btn--sm"
                  onClick={() => {
                    setPly(nextMoment.ply)
                    setRevealed(null)
                  }}
                >
                  Go to move {Math.ceil(nextMoment.ply / 2)}
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              ) : null}
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => setFlipped((value) => !value)}
              >
                <RefreshCw size={13} aria-hidden="true" />
                Flip board
              </button>
            </div>
          </section>
        )}

        <p className="footnote">
          {isOpera
            ? 'Engine sample. The live review stores every scan on-device and only deepens positions that mattered.'
            : 'Everything on this screen is local. Scan depth 8 is approximate; the largest swings are the ones worth trusting.'}
        </p>
      </div>
    </div>
  )
}
