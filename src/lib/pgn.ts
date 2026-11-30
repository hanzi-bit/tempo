import type { GameRow } from '../db/db'

export type GameSource = 'lichess' | 'chesscom' | 'pgn'

export interface ParsedGame {
  headers: Record<string, string>
  pgn: string
  moves: string
}

/** Split a PGN file into individual games, keeping each game's own headers. */
export function splitPgn(text: string): string[] {
  const cleaned = text.replace(/\r\n?/g, '\n').trim()
  if (!cleaned) return []

  const starts = [...cleaned.matchAll(/^\[Event\s+"/gm)].map((match) => match.index ?? 0)
  if (starts.length <= 1) return [cleaned]

  return starts
    .map((start, index) => cleaned.slice(start, starts[index + 1]).trim())
    .filter((block) => /\[Result\s+"/.test(block) && /\n\s*\d+\./.test(block))
}

export function parseHeaders(pgn: string): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const match of pgn.matchAll(/^\[(\w+)\s+"([^"]*)"\]$/gm)) {
    headers[match[1]] = match[2]
  }
  return headers
}

function parsePgnDate(headers: Record<string, string>): number {
  const date = headers.UTCDate || headers.Date || ''
  const time = headers.UTCTime || headers.Time || ''
  const parts = date.split('.').map(Number)
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return Date.now()
  }
  const [year, month, day] = parts
  const clock = time.split(':').map(Number)
  const hours = Number.isFinite(clock[0]) ? clock[0] : 12
  const minutes = Number.isFinite(clock[1]) ? clock[1] : 0
  const seconds = Number.isFinite(clock[2]) ? clock[2] : 0
  const stamp = Date.UTC(year, month - 1, day, hours, minutes, seconds)
  return Number.isNaN(stamp) ? Date.now() : stamp
}

export function openingFromHeaders(headers: Record<string, string>): string {
  if (headers.Opening) return headers.Opening
  const ecoUrl = headers.ECOUrl
  if (ecoUrl) {
    const slug = ecoUrl.split('/openings/')[1]?.split(/[?#]/)[0]
    if (slug) {
      return decodeURIComponent(slug)
        .replace(/-/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
    }
  }
  return headers.ECO ? `ECO ${headers.ECO}` : 'Unknown opening'
}

export function resultFromHeaders(headers: Record<string, string>): string {
  const result = headers.Result
  if (result === '1-0' || result === '0-1' || result === '1/2-1/2') return result
  return '*'
}

export function userSide(
  white: string,
  black: string,
  username?: string,
): 'white' | 'black' | undefined {
  if (!username) return undefined
  const name = username.toLowerCase()
  if (white.toLowerCase() === name) return 'white'
  if (black.toLowerCase() === name) return 'black'
  return undefined
}

export function outcomeFor(
  result: string,
  side: 'white' | 'black' | undefined,
): 'win' | 'loss' | 'draw' | undefined {
  if (!side) return undefined
  if (result === '1/2-1/2') return 'draw'
  if (result === '1-0') return side === 'white' ? 'win' : 'loss'
  if (result === '0-1') return side === 'black' ? 'win' : 'loss'
  return undefined
}

export function gameFromPgn(
  raw: string,
  options: { source: GameSource; username?: string; fallbackId?: string },
): GameRow | null {
  const pgn = raw.trim()
  if (!pgn) return null
  const headers = parseHeaders(pgn)
  const white = headers.White || 'White'
  const black = headers.Black || 'Black'
  const result = resultFromHeaders(headers)
  const side = userSide(white, black, options.username)
  const link = headers.Link || headers.Site || headers.GameId
  const externalId = link || headers.GameId

  const id = externalId
    ? `${options.source}:${externalId}`
    : `${options.source}:${options.fallbackId ?? randomId()}`

  return {
    id,
    source: options.source,
    externalId,
    white,
    black,
    whiteRating: headers.WhiteElo ? Number(headers.WhiteElo) || undefined : undefined,
    blackRating: headers.BlackElo ? Number(headers.BlackElo) || undefined : undefined,
    result,
    outcome: outcomeFor(result, side),
    userSide: side,
    playedAt: parsePgnDate(headers),
    timeControl: headers.TimeControl || '',
    event: headers.Event || '',
    opening: openingFromHeaders(headers),
    sourceUrl: /^https?:/.test(link ?? '') ? link : undefined,
    pgn,
    analysisState: 'new',
  }
}

export function parsePgnFile(
  text: string,
  username?: string,
): GameRow[] {
  return splitPgn(text)
    .map((block) =>
      gameFromPgn(block, { source: 'pgn', username, fallbackId: randomId() }),
    )
    .filter((game): game is GameRow => game !== null)
}

export function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return Math.random().toString(36).slice(2)
}
