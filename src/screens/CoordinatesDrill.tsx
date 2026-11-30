import { ArrowRight, Grid3x3, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSetting } from '../db/db'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1] as const
const TOTAL = 20

function randomSquare(previous?: string): string {
  let square = ''
  do {
    const file = FILES[Math.floor(Math.random() * 8)]
    const rank = RANKS[Math.floor(Math.random() * 8)]
    square = `${file}${rank}`
  } while (square === previous)
  return square
}

export default function CoordinatesDrill() {
  const [target, setTarget] = useState(() => randomSquare())
  const [picked, setPicked] = useState<string | null>(null)
  const [wasRight, setWasRight] = useState(false)
  const [asked, setAsked] = useState(1)
  const [right, setRight] = useState(0)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [finished, setFinished] = useState(false)
  const [showLabels, setShowLabels] = useState(false)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [elapsed, setElapsed] = useState(0)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (finished) return
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(id)
  }, [finished, startedAt])

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )

  const reset = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current)
    setTarget(randomSquare())
    setPicked(null)
    setWasRight(false)
    setAsked(1)
    setRight(0)
    setStreak(0)
    setBestStreak(0)
    setFinished(false)
    setStartedAt(Date.now())
    setElapsed(0)
  }, [])

  const pick = (square: string) => {
    if (finished || picked) return
    const correct = square === target
    setPicked(square)
    setWasRight(correct)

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

    const nextRight = correct ? right + 1 : right
    const nextStreak = correct ? streak + 1 : 0
    setRight(nextRight)
    setStreak(nextStreak)
    setBestStreak((value) => Math.max(value, nextStreak))

    timer.current = window.setTimeout(() => {
      if (asked >= TOTAL) {
        setFinished(true)
        setElapsed(Math.round((Date.now() - startedAt) / 1000))
      } else {
        setAsked((value) => value + 1)
        setTarget(randomSquare(square))
        setPicked(null)
        setWasRight(false)
      }
    }, correct ? 260 : 900)
  }

  const accuracy = Math.round((right / TOTAL) * 100)
  const answered = asked - (picked ? 0 : 1)

  if (finished) {
    const seconds = Math.max(elapsed, 1)
    return (
      <div className="drill">
        <div className="drill__head">
          <span className="label">Coordinates</span>
          <span className="chip chip--plain">20 squares</span>
        </div>

        <div className="drill__result">
          <div className="drill__score">{accuracy}%</div>
          <div className="muted" style={{ marginTop: 5, fontSize: 12.5 }}>
            {right} of {TOTAL} squares found
          </div>

          <div
            className="accuracy"
            style={{ justifyContent: 'center', marginTop: 18 }}
          >
            <div className="accuracy__item">
              <span className="accuracy__value">{(seconds / TOTAL).toFixed(1)}s</span>
              <span className="accuracy__label">per square</span>
            </div>
            <div className="accuracy__item">
              <span className="accuracy__value">{bestStreak}</span>
              <span className="accuracy__label">best streak</span>
            </div>
            <div className="accuracy__item">
              <span className="accuracy__value">{seconds}s</span>
              <span className="accuracy__label">total</span>
            </div>
          </div>

          <p
            className="muted"
            style={{
              marginTop: 16,
              fontSize: 12.5,
              lineHeight: 1.55,
              maxWidth: '34ch',
              marginInline: 'auto',
            }}
          >
            {accuracy >= 90
              ? 'Clean. Next time the squares come faster — that is the whole point.'
              : accuracy >= 70
                ? 'Solid. The misses are usually one file off; say the file before the rank.'
                : 'Slow down and name the file first, then the rank. Speed follows accuracy.'}
          </p>

          <div
            className="ask__actions"
            style={{ justifyContent: 'center', marginTop: 18 }}
          >
            <button className="btn btn--primary" onClick={reset}>
              <RotateCcw size={15} aria-hidden="true" />
              Run it again
            </button>
            <Link to="/train" className="btn btn--outline">
              Done
            </Link>
          </div>
        </div>

        <p className="footnote">
          Board vision is measured here, not assumed. Your score feeds the same
          skill ledger as the games.
        </p>
      </div>
    )
  }

  return (
    <div className="drill">
      <div className="drill__head">
        <button
          className={`toggle${showLabels ? ' is-on' : ''}`}
          onClick={() => setShowLabels((value) => !value)}
          aria-pressed={showLabels}
        >
          <span className="toggle__dot" aria-hidden="true" />
          Labels
        </button>
        <span className="mono muted">
          {right} / {answered} · {elapsed}s
        </span>
      </div>

      <div className="drill__prompt" aria-live="polite">
        {target}
      </div>
      <div className="drill__sub">
        {picked
          ? wasRight
            ? 'Found it.'
            : `That was ${picked}. The square was ${target}.`
          : 'Tap the square. Name the file first, then the rank.'}
      </div>

      <div className="drill__boardwrap">
        <div
          className="coordboard"
          role="group"
          aria-label="Coordinate drill board"
        >
          {RANKS.map((rank) =>
            FILES.map((file) => {
              const square = `${file}${rank}`
              const isPicked = picked === square
              const isTarget = picked !== null && target === square
              const classes = [
                'sq',
                (file.charCodeAt(0) - 97 + rank) % 2 === 0 ? 'sq--light' : 'sq--dark',
                isPicked ? (wasRight ? 'sq--good' : 'sq--bad') : '',
                !wasRight && isTarget ? 'sq--hint' : '',
              ]
                .filter(Boolean)
                .join(' ')

              return (
                <button
                  key={square}
                  className={classes}
                  onClick={() => pick(square)}
                  aria-label={`Square ${square}`}
                  disabled={picked !== null}
                >
                  {showLabels ? (
                    <span
                      className="mono"
                      style={{
                        position: 'absolute',
                        left: 4,
                        top: 3,
                        fontSize: 8,
                        opacity: 0.5,
                      }}
                    >
                      {square}
                    </span>
                  ) : null}
                </button>
              )
            }),
          )}
        </div>
      </div>

      <div className="spread" style={{ marginTop: 14 }}>
        <div className="row" style={{ gap: 6 }}>
          <Grid3x3 size={14} className="sage" aria-hidden="true" />
          <span className="mono muted">
            {asked} of {TOTAL}
          </span>
        </div>
        <div className="donebar" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => {
            const bucket = Math.ceil(((index + 1) / 8) * TOTAL)
            const state =
              answered >= bucket ? 'is-done' : index === 0 && answered === 0 ? 'is-now' : ''
            return <span key={index} className={`donebar__dot ${state}`} />
          })}
        </div>
        <div className="mono muted">
          streak <span className="gold">{streak}</span>
        </div>
      </div>

      <p className="footnote">
        No engine here. Just you and the board.
        <ArrowRight size={12} style={{ display: 'inline', marginLeft: 4 }} />
      </p>
    </div>
  )
}
