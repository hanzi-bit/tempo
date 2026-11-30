import { Chess } from 'chess.js'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronRight, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import Board from '../components/Board'
import { db, getSetting } from '../db/db'
import { review, qualityFromResult } from '../lib/sr'

function resolveMoment(ref: string): number | null {
  const match = /^moment:(\d+)$/.exec(ref)
  return match ? Number(match[1]) : null
}

export default function Drill() {
  const { openCoach } = useOutletContext<ShellContext>()
  const cards = useLiveQuery(
    () => db.cards.where('due').belowOrEqual(Date.now()).limit(20).toArray(),
    [],
    [],
  )
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null)
  const [fast, setFast] = useState(true)

  const card = cards?.[index]
  const momentId = card ? resolveMoment(card.ref) : null
  const moment = useLiveQuery(
    async () => (momentId ? (await db.moments.get(momentId)) ?? null : null),
    [momentId],
    null,
  )
  const game = useLiveQuery(
    async () => (moment ? (await db.games.get(moment.gameId)) ?? null : null),
    [moment?.gameId],
    null,
  )

  if (!cards || cards.length === 0) {
    return (
      <div className="screen">
        <div className="empty">
          <div className="empty__title">Nothing due right now.</div>
          <p className="empty__text">
            Drills unlock as games are analysed. Come back after a scan, or
            practise coordinates in the meantime.
          </p>
          <div className="empty__actions">
            <Link to="/train/coordinates" className="btn btn--gold btn--sm">
              Coordinates drill
            </Link>
            <Link to="/train" className="btn btn--outline btn--sm">
              Back
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!card || !moment || !game) {
    return (
      <div className="screen">
        <div className="empty">
          <div className="empty__icon">
            <span className="spin">♟</span>
          </div>
          <div className="empty__title">Loading drill…</div>
        </div>
      </div>
    )
  }

  // Position before the move.
  const chess = new Chess()
  try {
    chess.loadPgn(game.pgn)
  } catch {
    /* fall through */
  }
  const history = chess.history({ verbose: true })
  const plyIndex = moment.ply - 1
  // Recompute from start to be safe.
  const cursor = new Chess()
  const header = game.pgn.match(/^\[FEN\s+"([^"]+)"\]/m)?.[1]
  if (header) {
    try {
      cursor.load(header)
    } catch {
      /* ignore */
    }
  }
  for (let i = 0; i < plyIndex; i += 1) {
    try {
      cursor.move(history[i].san)
    } catch {
      break
    }
  }
  const fen = cursor.fen()

  const submit = async () => {
    if (result) return
    const normalized = answer.trim().toLowerCase().replace(/[+#?!]/g, '')
    const target = (moment.bestMove || '').toLowerCase().replace(/[+#?!]/g, '')
    const correct = normalized.length > 0 && normalized === target
    setResult(correct ? 'correct' : 'wrong')
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      void getSetting<boolean>('haptics').then((enabled) => {
        if (enabled === false) return
        try {
          navigator.vibrate(correct ? 12 : [30, 40, 30])
        } catch {
          /* ignore */
        }
      })
    }
    const quality = qualityFromResult(correct, fast)
    const updated = review(card, quality)
    await db.cards.update(card.id!, {
      interval: updated.interval,
      ease: updated.ease,
      reps: updated.reps,
      lapses: updated.lapses,
      due: updated.due,
    })
  }

  const next = () => {
    setResult(null)
    setAnswer('')
    setFast(true)
    setIndex((value) => (value + 1 < (cards?.length ?? 0) ? value + 1 : 0))
  }

  return (
    <div className="screen">
      <div className="review-board">
        <div className="review-board__inner">
          <div className="board-row">
            <div className="board-frame">
              <Board fen={fen} orientation="white" viewOnly label="Drill position" />
            </div>
          </div>
        </div>
      </div>

      <div className="ask" style={{ marginTop: 16 }}>
        <div className="label" style={{ marginBottom: 6 }}>
          Commit first
        </div>
        <h2 className="ask__q">What is the best move here?</h2>
        <p className="ask__sub">
          Name the move in SAN (e.g. Nf3) or UCI (e4e5). Reveal only after you
          have committed.
        </p>
        <div className="source-card__form" style={{ marginTop: 10 }}>
          <input
            className="input"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Your move"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={result !== null}
            aria-label="Your move"
          />
          {result === null ? (
            <button
              className="btn btn--gold btn--sm"
              onClick={() => void submit()}
              disabled={answer.trim().length === 0}
            >
              Reveal
            </button>
          ) : (
            <button className="btn btn--outline btn--sm" onClick={next}>
              Next
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {result ? (
          <div
            className={`banner ${result === 'correct' ? 'banner--good' : 'banner--danger'}`}
            style={{ marginTop: 12 }}
          >
            {result === 'correct' ? (
              <Check size={15} className="banner__icon" aria-hidden="true" />
            ) : (
              <X size={15} className="banner__icon" aria-hidden="true" />
            )}
            <span>
              {result === 'correct'
                ? `Correct — ${moment.bestMove} was the move.`
                : `The engine preferred ${moment.bestMove}. ${moment.playedMove} was played in the game.`}
            </span>
          </div>
        ) : null}

        {result ? (
          <p className="muted" style={{ marginTop: 10, fontSize: 12.5, lineHeight: 1.55 }}>
            {moment.kind === 'blunder' ? 'Blunder' : moment.kind === 'mistake' ? 'Mistake' : 'Inaccuracy'} ·{' '}
            {moment.swing.toFixed(1)} win-probability points. {game.white} —{' '}
            {game.black}.
          </p>
        ) : null}
      </div>

      <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
        <span className="caption">
          Card {index + 1} of {cards.length} due
        </span>
        <button
          className="btn btn--ghost btn--sm"
          onClick={() => openCoach('This drill')}
        >
          Ask coach
        </button>
      </div>
    </div>
  )
}
