import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, CloudDownload, Info } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { demoGames } from '../data/demo'
import { db, type GameRow } from '../db/db'
import { formatSpeed, formatTimeControl, relativeDate } from '../lib/format'

type Filter = 'all' | 'wins' | 'losses'

function outcomeOf(game: GameRow): 'win' | 'loss' | 'draw' | undefined {
  if (game.outcome) return game.outcome
  if (!game.userSide || game.result === '*') return undefined
  if (game.result === '1/2-1/2') return 'draw'
  if (game.result === '1-0') return game.userSide === 'white' ? 'win' : 'loss'
  return game.userSide === 'black' ? 'win' : 'loss'
}

function opponent(game: GameRow, username?: string): string {
  if (username) {
    return game.white.toLowerCase() === username.toLowerCase()
      ? game.black
      : game.white
  }
  return game.userSide === 'white' ? game.black : game.white
}

function realName(game: GameRow, username?: string): string {
  if (game.userSide) return `vs ${opponent(game, username)}`
  return `${game.white} — ${game.black}`
}

function statusLabel(game: GameRow): string {
  switch (game.analysisState) {
    case 'queued':
      return 'Queued'
    case 'scanning':
      return 'Scanning'
    case 'done':
    case 'focused':
      return 'Analyzed'
    default:
      return 'Not analyzed'
  }
}

export default function Games() {
  const [filter, setFilter] = useState<Filter>('all')
  const games = useLiveQuery(
    () => db.games.orderBy('playedAt').reverse().limit(300).toArray(),
    [],
    [],
  )
  const total = useLiveQuery(() => db.games.count(), [], 0)
  const settingRows = useLiveQuery(() => db.settings.toArray(), [], [])
  const username = settingRows.find((row) => row.key === 'lichessUsername')
    ?.value as string | undefined

  const hasLibrary = (total ?? 0) > 0
  const filteredReal = (games ?? []).filter((game) => {
    if (filter === 'all') return true
    const outcome = outcomeOf(game)
    return filter === 'wins' ? outcome === 'win' : outcome === 'loss'
  })

  const demo = demoGames.filter((game) => {
    if (filter === 'wins') return game.outcome === 'win'
    if (filter === 'losses') return game.outcome === 'loss'
    return true
  })

  const count = hasLibrary ? filteredReal.length : demo.length

  return (
    <div className="screen">
      <div className="toolbar" role="group" aria-label="Filter games">
        <div className="segmented">
          {(['all', 'wins', 'losses'] as const).map((value) => (
            <button
              key={value}
              className={`segment${filter === value ? ' is-on' : ''}`}
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
            >
              {value === 'all' ? 'All' : value === 'wins' ? 'Wins' : 'Losses'}
            </button>
          ))}
        </div>
        <span className="chip chip--plain">
          {count} {count === 1 ? 'game' : 'games'}
        </span>
        <Link
          to="/you/accounts"
          className="btn btn--ghost btn--sm"
          style={{ marginLeft: 'auto', flex: 'none' }}
        >
          <CloudDownload size={14} aria-hidden="true" />
          Sync
        </Link>
      </div>

      {hasLibrary ? (
        <div className="game-list">
          {filteredReal.length === 0 ? (
            <div className="empty" style={{ border: 0, background: 'transparent' }}>
              <div className="empty__title">Nothing here yet.</div>
              <p className="empty__text">
                No {filter === 'wins' ? 'wins' : 'losses'} in the last 300 games.
              </p>
            </div>
          ) : (
            filteredReal.map((game) => {
              const outcome = outcomeOf(game)
              const bar = outcome ?? 'draw'
              const tc = formatTimeControl(game.timeControl, formatSpeed(game.speed))
              const label =
                outcome === 'win'
                  ? 'Win'
                  : outcome === 'loss'
                    ? 'Loss'
                    : outcome === 'draw'
                      ? 'Draw'
                      : game.result === '1-0'
                        ? '1–0'
                        : game.result === '0-1'
                          ? '0–1'
                          : '½–½'
              return (
                <Link
                  key={game.id}
                  to={`/games/${encodeURIComponent(game.id)}`}
                  className="game-row"
                  aria-label={`${realName(game, username)}, ${game.result}`}
                >
                  <span className={`game-row__bar is-${bar}`} aria-hidden="true" />
                  <span className="game-row__main">
                    <span className="game-row__name">{realName(game, username)}</span>
                    <span className="game-row__meta">
                      <span>{relativeDate(game.playedAt)}</span>
                      <span className="game-row__dot" aria-hidden="true" />
                      <span>{tc}</span>
                      <span className="game-row__dot" aria-hidden="true" />
                      <span>{game.opening ?? 'Unknown opening'}</span>
                    </span>
                  </span>
                  <span className="game-row__right">
                    <span
                      className={`chip ${
                        outcome === 'win'
                          ? 'chip--sage'
                          : outcome === 'loss'
                            ? 'chip--danger'
                            : 'chip--plain'
                      }`}
                    >
                      {label}
                    </span>
                    <span className="game-row__hint">{statusLabel(game)}</span>
                  </span>
                  <ChevronRight
                    className="setting__chev"
                    size={16}
                    aria-hidden="true"
                  />
                </Link>
              )
            })
          )}
        </div>
      ) : (
        <>
          <div className="game-list">
            {demo.length === 0 ? (
              <div className="empty" style={{ border: 0, background: 'transparent' }}>
                <div className="empty__title">Nothing here yet.</div>
                <p className="empty__text">
                  No {filter === 'wins' ? 'wins' : 'losses'} in this sample.
                </p>
              </div>
            ) : (
              demo.map((game) => (
                <Link
                  key={game.id}
                  to={`/games/${game.id}`}
                  className="game-row"
                  aria-label={`${game.event}, ${game.result}`}
                >
                  <span
                    className={`game-row__bar is-${game.outcome}`}
                    aria-hidden="true"
                  />
                  <span className="game-row__main">
                    <span className="game-row__name">{game.event}</span>
                    <span className="game-row__meta">
                      <span>{game.date}</span>
                      <span className="game-row__dot" aria-hidden="true" />
                      <span>{game.timeControl}</span>
                      <span className="game-row__dot" aria-hidden="true" />
                      <span>{game.opening}</span>
                    </span>
                  </span>
                  <span className="game-row__right">
                    {game.status === 'analyzed' && game.accuracy ? (
                      <>
                        <span className="game-row__accuracy">
                          {game.accuracy.white}
                        </span>
                        <span className="game-row__hint">accuracy</span>
                      </>
                    ) : (
                      <>
                        <span className="chip chip--plain">Queued</span>
                        <span className="game-row__hint">analysis</span>
                      </>
                    )}
                  </span>
                  <ChevronRight
                    className="setting__chev"
                    size={16}
                    aria-hidden="true"
                  />
                </Link>
              ))
            )}
          </div>

          <div className="banner" style={{ marginTop: 14 }}>
            <Info className="banner__icon" size={15} aria-hidden="true" />
            <span>
              These are sample games. Import your own from Lichess, Chess.com or
              a PGN and this list becomes yours.
            </span>
          </div>

          <Link
            to="/you/accounts"
            className="btn btn--gold btn--block"
            style={{ marginTop: 12 }}
          >
            <CloudDownload size={15} aria-hidden="true" />
            Import your games
          </Link>
        </>
      )}

      {hasLibrary ? (
        <div className="banner" style={{ marginTop: 14 }}>
          <Info className="banner__icon" size={15} aria-hidden="true" />
          <span>
            Showing the newest 300 of {total} stored games. Analysis is queued
            locally; nothing is uploaded.
          </span>
        </div>
      ) : null}

      <p className="footnote">
        {hasLibrary
          ? 'Open any game to step through it before analysis.'
          : 'Lichess and Chess.com import will fill this library automatically.'}
      </p>
    </div>
  )
}
