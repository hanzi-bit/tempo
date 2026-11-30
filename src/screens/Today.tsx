import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDownRight,
  BookOpen,
  Check,
  ChevronRight,
  CloudDownload,
  Radar,
  Sparkles,
  TriangleAlert,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { ShellContext } from '../components/AppShell'
import Sparkline from '../components/Sparkline'
import { db } from '../db/db'
import {
  demoFocus,
  demoLedger,
  demoPlan,
  demoProfile,
  demoTrend,
  type PlanIcon,
} from '../data/demo'
import { relativeDate } from '../lib/format'
import { computeLedger } from '../lib/metrics'

const icons: Record<PlanIcon, LucideIcon> = {
  alert: TriangleAlert,
  zap: Zap,
  radar: Radar,
  book: BookOpen,
}

export default function Today() {
  const { openCoach } = useOutletContext<ShellContext>()
  const [done, setDone] = useState<Set<string>>(new Set())
  const [why, setWhy] = useState(false)
  const games = useLiveQuery(() => db.games.count(), [], 0)
  const gameRows = useLiveQuery(
    () => db.games.orderBy('playedAt').reverse().toArray(),
    [],
    [],
  )
  const analyses = useLiveQuery(() => db.analyses.toArray(), [], [])
  const newest = useLiveQuery(
    () => db.games.orderBy('playedAt').reverse().limit(1).toArray(),
    [],
    [],
  )
  const latest = newest?.[0]
  const hasLibrary = (games ?? 0) > 0

  const ledger = useMemo(() => {
    const hasAnalyzed = (gameRows ?? []).some((game) =>
      (analyses ?? []).some((a) => a.gameId === game.id),
    )
    if (!hasAnalyzed) return null
    return computeLedger(gameRows ?? [], analyses ?? [])
  }, [gameRows, analyses])
  const isSample = !ledger || ledger.length === 0
  const displayLedger = ledger && ledger.length ? ledger : demoLedger

  const toggle = (id: string) => {
    setDone((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="screen">
      <header className="today-head">
        <div>
          <h1 className="h1">Good evening.</h1>
          <p className="label today-date">Monday, 30 November</p>
        </div>
        <div
          className="rating"
          aria-label={`Blitz rating ${demoProfile.blitz}`}
        >
          <span className="rating__value">{demoProfile.blitz}</span>
          <span className="rating__label">blitz</span>
        </div>
      </header>

      {hasLibrary && latest ? (
        <Link
          to={`/games/${encodeURIComponent(latest.id)}`}
          className="card card--pad library-strip"
        >
          <span className="plan__icon" aria-hidden="true">
            <BookOpen size={16} strokeWidth={1.8} />
          </span>
          <span className="grow">
            <span className="h3" style={{ display: 'block' }}>
              Newest game
            </span>
            <span className="caption" style={{ display: 'block' }}>
              {latest.white} — {latest.black} · {relativeDate(latest.playedAt)}
            </span>
          </span>
          <ChevronRight
            className="setting__chev"
            size={17}
            aria-hidden="true"
          />
        </Link>
      ) : (
        <div className="card card--pad library-strip">
          <span className="plan__icon" aria-hidden="true">
            <CloudDownload size={16} strokeWidth={1.8} />
          </span>
          <span className="grow">
            <span className="h3" style={{ display: 'block' }}>
              Bring your games
            </span>
            <span className="caption" style={{ display: 'block' }}>
              Lichess, Chess.com or a PGN. Stays on this device.
            </span>
          </span>
          <Link to="/you/accounts" className="btn btn--gold btn--sm">
            Import
          </Link>
        </div>
      )}

      <section className="focus" aria-labelledby="focus-title" style={{ marginTop: 14 }}>
        <div className="spread">
          <span className="label">Today’s focus</span>
          <span className="chip chip--plain">Sample plan</span>
        </div>
        <h2 className="focus__title" id="focus-title">
          {demoFocus.title}
        </h2>
        <p className="focus__evidence">
          38% of your errors happen with <span className="mono">under 30s</span>{' '}
          on the clock. Short forced lines beat more opening theory.
        </p>
        <div className="focus__actions">
          <Link to="/train" className="btn btn--primary">
            Start 10 min
          </Link>
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => setWhy((value) => !value)}
            aria-expanded={why}
          >
            {why ? 'Hide' : 'Why this?'}
          </button>
        </div>
        {why ? <p className="focus__why">{demoFocus.why}</p> : null}
      </section>

      <section className="section" aria-labelledby="session-title">
        <div className="section__head">
          <span className="label" id="session-title">
            Session
          </span>
          <span className="section__meta">4 items · 10 min</span>
        </div>
        <div className="plan">
          {demoPlan.map((item) => {
            const Icon = icons[item.icon]
            const isDone = done.has(item.id)
            return (
              <button
                key={item.id}
                className={`plan__item${isDone ? ' is-done' : ''}`}
                onClick={() => toggle(item.id)}
                aria-pressed={isDone}
              >
                <span className="plan__icon" aria-hidden="true">
                  <Icon size={16} strokeWidth={1.8} />
                </span>
                <span className="plan__body">
                  <span className="plan__title">{item.title}</span>
                  <span className="plan__meta">{item.meta}</span>
                </span>
                <span className="plan__check" aria-hidden="true">
                  {isDone ? <Check size={13} strokeWidth={2.4} /> : null}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="trend-title">
        <div className="section__head">
          <span className="label" id="trend-title">
            Trend
          </span>
          <span className="section__meta">
            {hasLibrary ? 'sample until analysis' : 'last 30 games'}
          </span>
        </div>
        <div className="card card--pad">
          <div className="trend__top">
            <div>
              <div className="trend__value">4.2</div>
              <div className="caption" style={{ marginTop: 4 }}>
                Blunders per 100 moves
              </div>
            </div>
            <div className="trend__delta">
              <ArrowDownRight size={13} aria-hidden="true" />
              18% vs prior 30
            </div>
          </div>
          <Sparkline values={demoTrend} label="Blunders trending down" />
        </div>
      </section>

      <section className="section" aria-labelledby="ledger-title">
        <div className="section__head">
          <span className="label" id="ledger-title">
            Improvement ledger
          </span>
          <span className="section__meta">
            {isSample ? 'sample' : 'last 30 games'}
          </span>
        </div>
        <div className="ledger">
          {displayLedger.map((metric) => (
            <div className="ledger__cell" key={metric.label}>
              <div className="ledger__value">
                {metric.value}
                <span
                  className={`ledger__delta${metric.worse ? ' is-worse' : ''}`}
                >
                  {metric.delta}
                </span>
              </div>
              <div className="ledger__label">{metric.label}</div>
            </div>
          ))}
        </div>
        {isSample ? (
          <p className="muted" style={{ marginTop: 9, fontSize: 11.5, lineHeight: 1.5 }}>
            Not enough analyzed games yet. Showing sample metrics until your scans finish.
          </p>
        ) : null}
      </section>

      <button
        className="btn btn--ghost btn--block"
        style={{ marginTop: 18 }}
        onClick={() => openCoach("Today's plan")}
      >
        <Sparkles size={15} aria-hidden="true" />
        Ask the coach about this plan
      </button>

      <p className="footnote">
        {hasLibrary
          ? `${games?.toLocaleString()} games stored on this device. Open Games to replay them; the engine pass attaches next.`
          : 'Preview plan. Import your games to replace these samples.'}
      </p>
    </div>
  )
}
