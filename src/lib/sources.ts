import { db, type GameRow } from '../db/db'
import {
  gameFromPgn,
  openingFromHeaders,
  outcomeFor,
  parseHeaders,
  parsePgnFile,
  userSide,
} from './pgn'

const PAGE = 200

export interface SyncProgress {
  source: 'lichess' | 'chesscom' | 'pgn'
  fetched: number
  saved: number
  page: number
  label: string
}

export interface SyncOptions {
  signal?: AbortSignal
  since?: number
  onProgress?: (progress: SyncProgress) => void
  username?: string
}

export interface SyncResult {
  fetched: number
  saved: number
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Sync cancelled', 'AbortError')
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  checkAbort(signal)
  const response = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    if (response.status === 404) throw new Error('Player not found')
    if (response.status === 429) throw new Error('Rate limited. Try again in a minute.')
    throw new Error(`Request failed (${response.status})`)
  }
  return (await response.json()) as T
}

async function saveGames(games: GameRow[]): Promise<number> {
  if (games.length === 0) return 0
  await db.games.bulkPut(games)
  return games.length
}

interface LichessPlayer {
  user?: { name?: string; id?: string }
  aiLevel?: number
  rating?: number
}

interface LichessGame {
  id: string
  rated: boolean
  speed: string
  createdAt: number
  status: string
  winner?: 'white' | 'black'
  players: { white: LichessPlayer; black: LichessPlayer }
  opening?: { eco?: string; name?: string }
  clock?: { initial?: number; increment?: number }
  pgn?: string
}

export async function syncLichess(
  username: string,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const handle = username.trim()
  if (!handle) throw new Error('Enter a Lichess username')

  let since = options.since
  const initialSince = options.since
  let until: number | undefined
  let fetched = 0
  let saved = 0
  let page = 0

  for (;;) {
    checkAbort(options.signal)
    page += 1
    if (page === 1) {
      options.onProgress?.({
        source: 'lichess',
        fetched,
        saved,
        page,
        label: 'Contacting Lichess…',
      })
    }

    const params = new URLSearchParams({
      max: String(PAGE),
      pgnInJson: 'true',
      opening: 'true',
      clocks: 'false',
      evals: 'false',
    })
    if (since) params.set('since', String(since))
    if (until) params.set('until', String(until))

    const response = await fetch(
      `https://lichess.org/api/games/user/${encodeURIComponent(handle)}?${params.toString()}`,
      {
        signal: options.signal,
        headers: { Accept: 'application/x-ndjson' },
      },
    )

    if (response.status === 404) throw new Error(`Lichess has no player “${handle}”.`)
    if (response.status === 429)
      throw new Error('Lichess is rate limiting. Wait a minute and try again.')
    if (!response.ok) throw new Error(`Lichess request failed (${response.status}).`)

    const text = await response.text()
    const lines = text.split('\n').filter((line) => line.trim().length > 0)
    const games: GameRow[] = []

    for (const line of lines) {
      let raw: LichessGame
      try {
        raw = JSON.parse(line) as LichessGame
      } catch {
        continue
      }
      if (!raw.pgn || !raw.id) continue
      const white = raw.players.white.user?.name ?? 'Anonymous'
      const black = raw.players.black.user?.name ?? 'Anonymous'
      const side = userSide(white, black, handle)
      const result =
        raw.winner === 'white'
          ? '1-0'
          : raw.winner === 'black'
            ? '0-1'
            : ['aborted', 'noStart', 'created', 'started'].includes(raw.status)
              ? '*'
              : '1/2-1/2'
      const tc =
        raw.clock?.initial !== undefined
          ? `${raw.clock.initial}+${raw.clock.increment ?? 0}`
          : raw.speed

      games.push({
        id: `lichess:${raw.id}`,
        source: 'lichess',
        externalId: raw.id,
        white,
        black,
        whiteRating: raw.players.white.rating,
        blackRating: raw.players.black.rating,
        result,
        outcome: outcomeFor(result, side),
        userSide: side,
        playedAt: raw.createdAt,
        timeControl: tc,
        speed: raw.speed,
        opening: raw.opening?.name ?? 'Unknown opening',
        event: `${raw.rated ? 'Rated' : 'Casual'} ${raw.speed}`,
        sourceUrl: `https://lichess.org/${raw.id}`,
        pgn: raw.pgn,
        analysisState: 'new',
      })
    }

    fetched += games.length
    saved += await saveGames(games)
    options.onProgress?.({
      source: 'lichess',
      fetched,
      saved,
      page,
      label:
        games.length > 0
          ? `${games.length} games from Lichess`
          : 'Lichess is caught up',
    })

    if (games.length < PAGE) break
    const oldest = Math.min(...games.map((game) => game.playedAt))
    if (!Number.isFinite(oldest)) break
    if (initialSince && oldest <= initialSince) break
    since = undefined
    until = oldest - 1
  }

  return { fetched, saved }
}

interface ChesscomArchive {
  archives?: string[]
}

interface ChesscomPlayer {
  username: string
  rating?: number
  result: string
}

interface ChesscomGame {
  url: string
  pgn?: string
  time_control?: string
  time_class?: string
  rules?: string
  rated?: boolean
  end_time?: number
  white: ChesscomPlayer
  black: ChesscomPlayer
}

interface ChesscomMonth {
  games?: ChesscomGame[]
}

function resultForChesscom(game: ChesscomGame): string {
  if (game.white.result === 'win') return '1-0'
  if (game.black.result === 'win') return '0-1'
  const draws = [
    'agreed',
    'repetition',
    'repitition',
    'stalemate',
    'insufficient',
    '50move',
    'threefold',
  ]
  if (draws.includes(game.white.result) || draws.includes(game.black.result)) {
    return '1/2-1/2'
  }
  return '*'
}

function monthStamp(url: string): number | undefined {
  const match = url.match(/\/(\d{4})\/(\d{2})$/)
  if (!match) return undefined
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)
}

export async function syncChesscom(
  username: string,
  options: SyncOptions = {},
): Promise<SyncResult> {
  const handle = username.trim()
  if (!handle) throw new Error('Enter a Chess.com username')

  checkAbort(options.signal)
  const archiveData = await fetchJson<ChesscomArchive>(
    `https://api.chess.com/pub/player/${encodeURIComponent(handle.toLowerCase())}/games/archives`,
    options.signal,
  )
  const archives = [...(archiveData.archives ?? [])].reverse()
  if (archives.length === 0) throw new Error(`No public games for “${handle}”.`)

  let fetched = 0
  let saved = 0
  let page = 0

  for (const archive of archives) {
    checkAbort(options.signal)
    if (options.since) {
      const stamp = monthStamp(archive)
      if (stamp !== undefined && stamp + 31 * 24 * 60 * 60 * 1000 < options.since) {
        break
      }
    }

    page += 1
    const month = await fetchJson<ChesscomMonth>(archive, options.signal)
    const rows: GameRow[] = []

    for (const raw of month.games ?? []) {
      if (raw.rules && raw.rules !== 'chess') continue
      if (!raw.pgn || !raw.url) continue
      const headers = parseHeaders(raw.pgn)
      const result = resultForChesscom(raw)
      const side = userSide(raw.white.username, raw.black.username, handle)
      rows.push({
        id: `chesscom:${raw.url}`,
        source: 'chesscom',
        externalId: raw.url,
        white: raw.white.username,
        black: raw.black.username,
        whiteRating: raw.white.rating,
        blackRating: raw.black.rating,
        result,
        outcome: outcomeFor(result, side),
        userSide: side,
        playedAt: (raw.end_time ?? Date.now() / 1000) * 1000,
        timeControl: raw.time_control ?? '',
        speed: raw.time_class,
        opening: openingFromHeaders(headers),
        event: `${raw.rated ? 'Rated' : 'Casual'} ${raw.time_class ?? 'game'}`,
        sourceUrl: raw.url,
        pgn: raw.pgn,
        analysisState: 'new',
      })
    }

    fetched += rows.length
    saved += await saveGames(rows)
    options.onProgress?.({
      source: 'chesscom',
      fetched,
      saved,
      page,
      label: rows.length > 0 ? `${rows.length} games from Chess.com` : 'Month skipped',
    })
  }

  if (saved === 0 && !options.since) {
    throw new Error(`No standard games found for “${handle}”.`)
  }
  return { fetched, saved }
}

export async function importPgn(
  text: string,
  username?: string,
): Promise<{ games: GameRow[]; saved: number }> {
  const games = parsePgnFile(text, username)
  if (games.length === 0) throw new Error('No games found in that PGN.')
  await db.games.bulkPut(games)
  return { games, saved: games.length }
}

/** Parse one PGN string into a game row without storing it. */
export function previewPgn(raw: string, username?: string): GameRow | null {
  return gameFromPgn(raw, {
    source: 'pgn',
    username,
    fallbackId: crypto.randomUUID(),
  })
}
